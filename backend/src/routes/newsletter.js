import { Router, urlencoded } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { requireAdmin } from '../auth/admin.js';
import { env } from '../config/env.js';
import { one, query, transaction } from '../config/db.js';
import { sendMail } from '../mail/mailer.js';
import { startSending } from '../mail/newsletterSender.js';
import { newsletterEmail, reasonForAudience } from '../mail/templates/newsletter.js';
import {
  AUDIENCES,
  addSubscriber,
  audienceEmails,
  listSubscribers as list,
  newUnsubscribeToken,
  unsubscribeByToken,
} from '../models/Subscriber.js';
import { fromJson } from '../config/db.js';

const router = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-ups from this address. Please try again later.' },
});

const unsubscribeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many tries. Please wait a few minutes and try again.' },
});

router.post('/newsletter', limiter, async (req, res) => {
  const parsed = z
    .object({ email: z.email().max(254).transform((e) => e.toLowerCase()), source: z.string().trim().max(40).default('footer') })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please enter a valid email address.' });
  const { email, source } = parsed.data;
  const added = await addSubscriber({ email, source });
  res.status(added ? 201 : 200).json({ result: added ? 'subscribed' : 'already' });
});

router.post('/newsletter/unsubscribe', unsubscribeLimiter, urlencoded({ extended: false, limit: '2kb' }), async (req, res) => {
  const token = String(req.query.token ?? req.body?.token ?? '');
  const removed = await unsubscribeByToken(token);
  res.json({ result: removed ? 'removed' : 'not_found' });
});

router.get('/admin/newsletter', requireAdmin, async (req, res) => res.json({ subscribers: await list() }));

router.delete('/admin/newsletter/:email', requireAdmin, async (req, res) => {
  await query('DELETE FROM subscribers WHERE email = ?', [String(req.params.email).toLowerCase()]);
  res.json({ subscribers: await list() });
});

const URL_RE = /^(https?:\/\/[^\s<>"]+|\/[^\s<>"]*)$/i;
const contentSchema = z
  .object({
    subject: z.string().trim().min(1, 'Write a subject.').max(150),
    message: z.string().trim().min(1, 'Write a message.').max(10_000),
    buttonLabel: z.string().trim().max(40).default(''),
    buttonUrl: z
      .string()
      .trim()
      .max(500)
      .refine((u) => u === '' || URL_RE.test(u), 'Use a full link (https://…) or a page of the website (/collections/sale).')
      .default(''),
    audience: z.enum(AUDIENCES).default('subscribers'),
    emails: z.array(z.email().max(254).transform((e) => e.toLowerCase())).max(500).default([]),
  })
  .superRefine((c, ctx) => {
    if (c.audience === 'chosen' && !c.emails.length) {
      ctx.addIssue({ code: 'custom', path: ['emails'], message: 'Add at least one email.' });
    }
    if (c.buttonLabel && !c.buttonUrl) ctx.addIssue({ code: 'custom', path: ['buttonUrl'], message: 'Add the link the button opens.' });
    if (c.buttonUrl && !c.buttonLabel) ctx.addIssue({ code: 'custom', path: ['buttonLabel'], message: 'Write the button’s text.' });
  });

const invalid = (res, error) =>
  res.status(400).json({ error: 'Please check the email.', fields: z.flattenError(error).fieldErrors });

router.use('/admin/newsletter/emails', requireAdmin);

router.post('/admin/newsletter/emails/preview', (req, res) => {
  const parsed = contentSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const { subject, html } = newsletterEmail(parsed.data, { token: '0'.repeat(32), reason: reasonForAudience(parsed.data.audience) });
  res.json({ subject, html });
});

router.get('/admin/newsletter/emails/audience', async (req, res) => {
  const [subscribers, customers, everyone, optedOut] = await Promise.all([
    audienceEmails('subscribers'),
    audienceEmails('customers'),
    audienceEmails('everyone'),
    query('SELECT email FROM email_optouts ORDER BY email'),
  ]);
  res.json({
    subscribers: subscribers.length,
    customers: customers.length,
    everyone: everyone.length,
    optedOut: optedOut.map((r) => r.email),
  });
});

router.post('/admin/newsletter/emails/test', async (req, res) => {
  const parsed = contentSchema
    .and(z.object({ to: z.email().max(254).optional() }))
    .safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const to = parsed.data.to || env.ownerEmail;
  if (!to) return res.status(400).json({ error: 'Type the address to send the test to.' });
  const email = newsletterEmail(parsed.data, { token: '0'.repeat(32), reason: reasonForAudience(parsed.data.audience) });
  try {
    await sendMail({ to, ...email, subject: `[Provë] ${email.subject}` });
  } catch (err) {
    console.error(`Newsletter test to ${to} failed: ${err.message}`);
    return res.status(502).json({ error: `The test email couldn’t be sent: ${err.message}` });
  }
  res.json({ sentTo: to });
});

const campaignPublic = (r) => ({
  id: String(r.id),
  subject: r.subject,
  message: r.message,
  buttonLabel: r.button_label ?? '',
  buttonUrl: r.button_url ?? '',
  audience: r.audience ?? 'subscribers',
  emails: fromJson(r.recipients, []),
  status: r.status,
  note: r.note ?? '',
  createdAt: r.created_at,
  finishedAt: r.finished_at ?? null,
  total: Number(r.total ?? 0),
  sent: Number(r.sent ?? 0),
  failed: Number(r.failed ?? 0),
  pending: Number(r.pending ?? 0),
  skipped: Number(r.skipped ?? 0),
});

const CAMPAIGN_SQL = `
  SELECT c.*, COUNT(d.email) AS total,
         COALESCE(SUM(d.status = 'sent'), 0) AS sent,
         COALESCE(SUM(d.status = 'failed'), 0) AS failed,
         COALESCE(SUM(d.status = 'pending'), 0) AS pending,
         COALESCE(SUM(d.status = 'skipped'), 0) AS skipped
    FROM newsletter_campaigns c LEFT JOIN newsletter_deliveries d ON d.campaign_id = c.id`;

const findCampaign = async (id) =>
  /^\d{1,10}$/.test(String(id)) ? one(`${CAMPAIGN_SQL} WHERE c.id = ? GROUP BY c.id`, [Number(id)]) : null;

router.get('/admin/newsletter/emails', async (req, res) => {
  const rows = await query(`${CAMPAIGN_SQL} GROUP BY c.id ORDER BY c.id DESC LIMIT 100`);
  res.json({ emails: rows.map(campaignPublic) });
});

const busy = (res) =>
  res.status(409).json({ error: 'Another newsletter is still being sent. Wait for it to finish, or stop it first.' });

async function startCampaign(id) {
  return transaction(async (conn) => {
    const run = async (sql, params) => (await conn.query(sql, params))[0];
    const [[campaign]] = await conn.query('SELECT audience, recipients FROM newsletter_campaigns WHERE id = ? FOR UPDATE', [id]);
    const emails = await audienceEmails(campaign.audience, fromJson(campaign.recipients, []), run);
    if (!emails.length) return false;
    for (let i = 0; i < emails.length; i += 200) {
      await conn.query('INSERT IGNORE INTO newsletter_deliveries (campaign_id, email, status, token) VALUES ?', [
        emails.slice(i, i + 200).map((email) => [id, email, 'pending', newUnsubscribeToken()]),
      ]);
    }
    await conn.query("UPDATE newsletter_campaigns SET status = 'sending', note = NULL, created_at = ?, finished_at = NULL WHERE id = ?", [
      Date.now(),
      id,
    ]);
    return true;
  });
}

const noSubscribers = (res) =>
  res.status(400).json({ error: 'There’s nobody to send it to: the people you chose have no email, or all unsubscribed.' });

const savedAudience = ({ audience, emails }) => [audience, audience === 'chosen' ? JSON.stringify([...new Set(emails)]) : null];

router.post('/admin/newsletter/emails', async (req, res) => {
  const parsed = contentSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const { subject, message, buttonLabel, buttonUrl } = parsed.data;
  const draft = req.body?.draft === true;
  if (!draft && (await one("SELECT id FROM newsletter_campaigns WHERE status = 'sending' LIMIT 1"))) return busy(res);
  const result = await query(
    "INSERT INTO newsletter_campaigns (subject, message, button_label, button_url, audience, recipients, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'draft', ?)",
    [subject, message, buttonLabel || null, buttonUrl || null, ...savedAudience(parsed.data), Date.now()]
  );
  const id = result.insertId;
  if (!draft) {
    if (!(await startCampaign(id))) {
      await query('DELETE FROM newsletter_campaigns WHERE id = ?', [id]);
      return noSubscribers(res);
    }
    console.log(`Newsletter ${id} "${subject}": sending`);
    startSending();
  }
  res.status(draft ? 201 : 202).json({ email: campaignPublic(await findCampaign(id)) });
});

router.put('/admin/newsletter/emails/:id', async (req, res) => {
  const campaign = await findCampaign(req.params.id);
  if (!campaign) return res.status(404).json({ error: 'This email no longer exists.' });
  if (campaign.status === 'sending') return res.status(409).json({ error: 'Stop it before changing it.' });
  if (campaign.status === 'sent') {
    return res.status(409).json({ error: 'This email has already gone to everyone. Use “Use again” to make a copy you can change.' });
  }
  const parsed = contentSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const { subject, message, buttonLabel, buttonUrl } = parsed.data;
  const audience = campaign.status === 'draft' ? savedAudience(parsed.data) : [campaign.audience, campaign.recipients];
  await query(
    'UPDATE newsletter_campaigns SET subject = ?, message = ?, button_label = ?, button_url = ?, audience = ?, recipients = ? WHERE id = ?',
    [subject, message, buttonLabel || null, buttonUrl || null, ...audience, campaign.id]
  );
  res.json({ email: campaignPublic(await findCampaign(campaign.id)) });
});

router.post('/admin/newsletter/emails/:id/send', async (req, res) => {
  const campaign = await findCampaign(req.params.id);
  if (!campaign) return res.status(404).json({ error: 'This email no longer exists.' });
  if (campaign.status !== 'draft') return res.status(409).json({ error: 'This email has already been sent.' });
  if (await one("SELECT id FROM newsletter_campaigns WHERE status = 'sending' LIMIT 1")) return busy(res);
  if (!(await startCampaign(campaign.id))) return noSubscribers(res);
  console.log(`Newsletter ${campaign.id} "${campaign.subject}": sending`);
  startSending();
  res.status(202).json({ email: campaignPublic(await findCampaign(campaign.id)) });
});

router.delete('/admin/newsletter/emails/:id', async (req, res) => {
  const campaign = await findCampaign(req.params.id);
  if (!campaign) return res.status(404).json({ error: 'This email no longer exists.' });
  if (campaign.status === 'sending') return res.status(409).json({ error: 'Stop it before deleting it.' });
  await query('DELETE FROM newsletter_campaigns WHERE id = ?', [campaign.id]);
  res.status(204).end();
});

router.post('/admin/newsletter/emails/:id/stop', async (req, res) => {
  const campaign = await findCampaign(req.params.id);
  if (!campaign) return res.status(404).json({ error: 'This email no longer exists.' });
  await query("UPDATE newsletter_campaigns SET status = 'stopped', note = 'Stopped by you', finished_at = ? WHERE id = ? AND status = 'sending'", [
    Date.now(),
    campaign.id,
  ]);
  res.json({ email: campaignPublic(await findCampaign(campaign.id)) });
});

router.post('/admin/newsletter/emails/:id/resume', async (req, res) => {
  const campaign = await findCampaign(req.params.id);
  if (!campaign) return res.status(404).json({ error: 'This email no longer exists.' });
  if (campaign.status === 'sending') return res.json({ email: campaignPublic(campaign) });
  if (campaign.status === 'draft') return res.status(409).json({ error: 'This email hasn’t been sent yet.' });
  if (await one("SELECT id FROM newsletter_campaigns WHERE status = 'sending' AND id <> ? LIMIT 1", [campaign.id])) return busy(res);
  await query("UPDATE newsletter_deliveries SET status = 'pending', error = NULL WHERE campaign_id = ? AND status = 'failed'", [campaign.id]);
  await query("UPDATE newsletter_campaigns SET status = 'sending', note = NULL, finished_at = NULL WHERE id = ?", [campaign.id]);
  startSending();
  res.json({ email: campaignPublic(await findCampaign(campaign.id)) });
});

router.get('/admin/newsletter/emails/:id/failed', async (req, res) => {
  const campaign = await findCampaign(req.params.id);
  if (!campaign) return res.status(404).json({ error: 'This email no longer exists.' });
  const rows = await query(
    "SELECT email, error FROM newsletter_deliveries WHERE campaign_id = ? AND status = 'failed' ORDER BY email",
    [campaign.id]
  );
  res.json({ failed: rows });
});

export default router;
