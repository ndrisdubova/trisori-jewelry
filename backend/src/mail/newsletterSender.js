import { setTimeout as sleep } from 'node:timers/promises';
import { env } from '../config/env.js';
import { one, query } from '../config/db.js';
import { sendMail } from './mailer.js';
import { newsletterEmail } from './templates/newsletter.js';
import { newUnsubscribeToken } from '../models/Subscriber.js';

const STOP_AFTER_FAILURES = 5;

const campaignContent = (row) => ({
  subject: row.subject,
  message: row.message,
  buttonLabel: row.button_label ?? '',
  buttonUrl: row.button_url ?? '',
});

const mark = (campaignId, email, status, error = null) =>
  query('UPDATE newsletter_deliveries SET status = ?, error = ?, sent_at = ? WHERE campaign_id = ? AND email = ?', [
    status,
    error,
    status === 'sent' ? Date.now() : null,
    campaignId,
    email,
  ]);

async function sendCampaign(campaign) {
  const content = campaignContent(campaign);
  let failsInARow = 0;
  let first = true;
  for (;;) {
    const current = await one('SELECT status FROM newsletter_campaigns WHERE id = ?', [campaign.id]);
    if (current?.status !== 'sending') return;

    const next = await one(
      `SELECT d.email, d.token,
              EXISTS (SELECT 1 FROM email_optouts o WHERE o.email = d.email) AS opted_out,
              EXISTS (SELECT 1 FROM subscribers s WHERE s.email = d.email) AS subscribed,
              EXISTS (SELECT 1 FROM users u WHERE u.email = d.email AND u.role = 'customer') AS customer
         FROM newsletter_deliveries d
        WHERE d.campaign_id = ? AND d.status = 'pending'
        ORDER BY d.email LIMIT 1`,
      [campaign.id]
    );
    if (!next) {
      await query("UPDATE newsletter_campaigns SET status = 'sent', finished_at = ? WHERE id = ? AND status = 'sending'", [
        Date.now(),
        campaign.id,
      ]);
      console.log(`Newsletter ${campaign.id} "${campaign.subject}": finished`);
      return;
    }
    if (next.opted_out) {
      await mark(campaign.id, next.email, 'skipped', 'Unsubscribed before it was sent');
      continue;
    }
    if (campaign.audience === 'subscribers' && !next.subscribed) {
      await mark(campaign.id, next.email, 'skipped', 'No longer a subscriber');
      continue;
    }
    if (!next.token) {
      next.token = newUnsubscribeToken();
      await query('UPDATE newsletter_deliveries SET token = ? WHERE campaign_id = ? AND email = ?', [next.token, campaign.id, next.email]);
    }
    const reason = next.subscribed ? 'subscriber' : next.customer ? 'customer' : 'other';
    if (!first && env.newsletterPauseMs) {
      await sleep(env.newsletterPauseMs);
      const still = await one('SELECT status FROM newsletter_campaigns WHERE id = ?', [campaign.id]);
      if (still?.status !== 'sending') return;
    }
    first = false;

    try {
      await sendMail({ to: next.email, ...newsletterEmail(content, { token: next.token, reason }) });
      await mark(campaign.id, next.email, 'sent');
      failsInARow = 0;
    } catch (err) {
      await mark(campaign.id, next.email, 'failed', String(err.message).slice(0, 250));
      console.error(`Newsletter ${campaign.id}: could not email ${next.email}: ${err.message}`);
      failsInARow += 1;
      if (failsInARow >= STOP_AFTER_FAILURES) {
        await query(
          "UPDATE newsletter_campaigns SET status = 'stopped', note = ?, finished_at = ? WHERE id = ? AND status = 'sending'",
          [`Stopped after ${STOP_AFTER_FAILURES} emails in a row failed: ${String(err.message).slice(0, 150)}`, Date.now(), campaign.id]
        );
        return;
      }
    }
  }
}

async function sendAll() {
  for (;;) {
    const campaign = await one("SELECT * FROM newsletter_campaigns WHERE status = 'sending' ORDER BY id LIMIT 1");
    if (!campaign) return;
    await sendCampaign(campaign);
  }
}

let running = false;
let again = false;

export function startSending() {
  if (running) {
    again = true;
    return;
  }
  running = true;
  (async () => {
    try {
      do {
        again = false;
        await sendAll();
      } while (again);
    } catch (err) {
      console.error(`Newsletter: sending paused by an error: ${err.message}`);
    } finally {
      running = false;
    }
  })();
}
