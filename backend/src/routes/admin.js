import { randomInt } from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { adminConfigured, issueToken, passwordMatches, requireAdmin } from '../auth/admin.js';
import { isDuplicate, query } from '../config/db.js';
import { couponCodeTaken, couponForAdmin, findCouponById, listCoupons } from '../models/Coupon.js';
import { clearFails, lockedFor, recordFail } from '../models/LoginGuard.js';
import { env } from '../config/env.js';
import { locked } from './auth.js';
import { sendMail } from '../mail/mailer.js';
import { couponGiftEmail } from '../mail/templates/couponGift.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait 15 minutes and try again.' },
});

router.post('/login', loginLimiter, async (req, res) => {
  if (!adminConfigured()) {
    return res.status(503).json({ error: 'The admin password is not set up on the server (ADMIN_PASSWORD_HASH).' });
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const minutes = await lockedFor(env.adminEmail);
  if (minutes) return locked(res, minutes);
  if (!password || password.length > 200 || !(await passwordMatches(password))) {
    const nowLocked = await recordFail(env.adminEmail);
    if (nowLocked) return locked(res, nowLocked);
    return res.status(401).json({ error: 'That password isn’t right.' });
  }
  await clearFails(env.adminEmail);
  res.json(issueToken());
});

router.use('/coupons', requireAdmin);

const email = z.email().max(254).transform((e) => e.toLowerCase());
const CODE = /^[A-Z0-9][A-Z0-9-]{2,29}$/;

const fields = {
  code: z
    .string()
    .trim()
    .transform((c) => c.toUpperCase())
    .refine((c) => c === '' || CODE.test(c), 'Use 3 to 30 letters, numbers or dashes.'),
  type: z.enum(['percent', 'fixed']),
  value: z.number().finite().positive().max(100_000),
  minSubtotal: z.number().finite().min(0).max(1_000_000),
  maxUses: z.number().int().min(1).max(1_000_000).nullable(),
  expiresAt: z.number().int().positive().nullable(),
  active: z.boolean(),
  customers: z.array(email).max(500),
  oncePerCustomer: z.boolean(),
  note: z.string().trim().max(200),
};

const checkPercent = (c) => c.type !== 'percent' || c.value <= 100;
const percentRule = { message: 'A percentage can’t be over 100.', path: ['value'] };
const createSchema = z
  .object({
    ...fields,
    code: fields.code.default(''),
    minSubtotal: fields.minSubtotal.default(0),
    maxUses: fields.maxUses.default(null),
    expiresAt: fields.expiresAt.default(null),
    active: fields.active.default(true),
    customers: fields.customers.default([]),
    oncePerCustomer: fields.oncePerCustomer.default(true),
    note: fields.note.default(''),
  })
  .refine(checkPercent, percentRule);
const updateSchema = z.object(fields).partial();

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const randomCode = () => `TR-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

const invalid = (res, error) =>
  res.status(400).json({ error: 'Please check the fields.', fields: z.flattenError(error).fieldErrors });

const duplicate = (res) => res.status(409).json({ error: 'A coupon with this code already exists.', fields: { code: ['A coupon with this code already exists.'] } });

router.get('/coupons', async (req, res) => {
  res.json({ coupons: (await listCoupons()).map(couponForAdmin) });
});

const COLUMN = {
  code: 'code',
  type: 'type',
  value: 'value',
  minSubtotal: 'min_subtotal',
  maxUses: 'max_uses',
  expiresAt: 'expires_at',
  active: 'active',
  customers: 'customers',
  oncePerCustomer: 'once_per_customer',
  note: 'note',
};
const toColumn = (key, value) => {
  if (key === 'customers') return JSON.stringify(value);
  if (key === 'active' || key === 'oncePerCustomer') return value ? 1 : 0;
  return value;
};

router.post('/coupons', async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const data = { ...parsed.data, customers: [...new Set(parsed.data.customers)] };
  if (!data.code) {
    do data.code = randomCode();
    while (await couponCodeTaken(data.code));
  } else if (await couponCodeTaken(data.code)) {
    return duplicate(res);
  }
  const keys = Object.keys(COLUMN);
  const now = Date.now();
  try {
    const result = await query(
      `INSERT INTO coupons (${keys.map((k) => COLUMN[k]).join(', ')}, created_at, updated_at) VALUES (?)`,
      [[...keys.map((k) => toColumn(k, data[k])), now, now]]
    );
    res.status(201).json({ coupon: couponForAdmin(await findCouponById(result.insertId)) });
  } catch (err) {
    if (isDuplicate(err)) return duplicate(res);
    throw err;
  }
});

router.patch('/coupons/:id', async (req, res) => {
  const coupon = await findCouponById(req.params.id);
  if (!coupon) return res.status(404).json({ error: 'This coupon no longer exists.' });
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const changes = { ...parsed.data };
  if (changes.code === '') delete changes.code;
  if (changes.code && changes.code !== coupon.code && (await couponCodeTaken(changes.code))) return duplicate(res);
  if (changes.customers) changes.customers = [...new Set(changes.customers)];
  const next = { type: changes.type ?? coupon.type, value: changes.value ?? coupon.value };
  if (!checkPercent(next)) return res.status(400).json({ error: 'A percentage can’t be over 100.', fields: { value: ['A percentage can’t be over 100.'] } });
  const keys = Object.keys(changes).filter((k) => k in COLUMN);
  if (keys.length) {
    try {
      await query(`UPDATE coupons SET ${keys.map((k) => `${COLUMN[k]} = ?`).join(', ')}, updated_at = ? WHERE id = ?`, [
        ...keys.map((k) => toColumn(k, changes[k])),
        Date.now(),
        coupon.id,
      ]);
    } catch (err) {
      if (isDuplicate(err)) return duplicate(res);
      throw err;
    }
  }
  res.json({ coupon: couponForAdmin(await findCouponById(coupon.id)) });
});

router.delete('/coupons/:id', async (req, res) => {
  const coupon = await findCouponById(req.params.id);
  if (!coupon) return res.status(404).json({ error: 'This coupon no longer exists.' });
  await query('DELETE FROM coupons WHERE id = ?', [coupon.id]);
  res.status(204).end();
});

const sendSchema = z.object({
  emails: z.array(email).min(1).max(200),
  lang: z.enum(['sq', 'en']).default('sq'),
  message: z.string().trim().max(1000).default(''),
});

router.post('/coupons/:id/send', async (req, res) => {
  const coupon = await findCouponById(req.params.id);
  if (!coupon) return res.status(404).json({ error: 'This coupon no longer exists.' });
  const parsed = sendSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const { lang, message } = parsed.data;
  const emails = [...new Set(parsed.data.emails)];

  if (coupon.customers.length) {
    const outside = emails.filter((e) => !coupon.customers.includes(e));
    if (outside.length) {
      return res.status(400).json({ error: `This code is only for its own customers. Add ${outside.join(', ')} to it first.` });
    }
  }
  if (!coupon.active) return res.status(400).json({ error: 'This coupon is switched off. Switch it on before sending it.' });
  if (coupon.maxUses && coupon.uses.length >= coupon.maxUses) {
    return res.status(400).json({ error: 'This coupon has been used up. Raise how many times it can be used before sending it.' });
  }
  if (coupon.expiresAt && coupon.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'This coupon has expired. Change its end date before sending it.' });
  }

  const { subject, html, text } = couponGiftEmail(coupon, { lang, message });
  const sent = [];
  const failed = [];
  for (const to of emails) {
    try {
      await sendMail({ to, subject, html, text });
      sent.push({ email: to, lang, at: Date.now() });
    } catch (err) {
      console.error(`Coupon ${coupon.code}: could not email ${to}: ${err.message}`);
      failed.push(to);
    }
  }
  if (sent.length) {
    await query('INSERT INTO coupon_sends (coupon_id, email, lang, sent_at) VALUES ?', [
      sent.map((x) => [coupon.id, x.email, x.lang, x.at]),
    ]);
  }
  console.log(`Coupon ${coupon.code} emailed to ${sent.length} of ${emails.length}`);
  res.status(failed.length && !sent.length ? 502 : 200).json({
    ...(failed.length && !sent.length ? { error: 'The emails could not be sent. Check the email settings.' } : {}),
    sent: sent.map((s) => s.email),
    failed,
    coupon: couponForAdmin(await findCouponById(coupon.id)),
  });
});

export default router;
