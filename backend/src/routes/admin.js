// The admin's routes:
//   POST   /api/admin/login              password → token (5 hours)
//   GET    /api/admin/coupons            every coupon
//   POST   /api/admin/coupons            create (an empty code gets a random one)
//   PATCH  /api/admin/coupons/:id        change
//   DELETE /api/admin/coupons/:id        delete
//   POST   /api/admin/coupons/:id/send   email the code to customers
import { randomInt } from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { z } from 'zod';
import { adminConfigured, issueToken, passwordMatches, requireAdmin } from '../auth/admin.js';
import { Coupon } from '../models/Coupon.js';
import { clearFails, lockedFor, recordFail } from '../models/LoginGuard.js';
import { env } from '../config/env.js';
import { locked } from './auth.js';
import { sendMail } from '../mail/mailer.js';
import { couponGiftEmail } from '../mail/templates/couponGift.js';

const router = Router();

/* ---------- Sign-in ---------- */

// The admin account locks like any other (4 wrong passwords → 5 minutes); this is a backstop per visitor.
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

/* ---------- Coupons ---------- */

router.use('/coupons', requireAdmin);

const email = z.email().max(254).transform((e) => e.toLowerCase());
const CODE = /^[A-Z0-9][A-Z0-9-]{2,29}$/;

// The fields, without defaults: a change (PATCH) only touches the fields it sends.
const fields = {
  code: z
    .string()
    .trim()
    .transform((c) => c.toUpperCase())
    .refine((c) => c === '' || CODE.test(c), 'Use 3 to 30 letters, numbers or dashes.'),
  type: z.enum(['percent', 'fixed']),
  value: z.number().finite().positive().max(100_000),
  minSubtotal: z.number().finite().min(0).max(1_000_000),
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
    expiresAt: fields.expiresAt.default(null),
    active: fields.active.default(true),
    customers: fields.customers.default([]),
    oncePerCustomer: fields.oncePerCustomer.default(true),
    note: fields.note.default(''),
  })
  .refine(checkPercent, percentRule);
const updateSchema = z.object(fields).partial();

// Easy to read out: no 0/O or 1/I/L.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const randomCode = () => `TR-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

const forAdmin = (c) => ({
  id: c.id,
  code: c.code,
  type: c.type,
  value: c.value,
  minSubtotal: c.minSubtotal,
  expiresAt: c.expiresAt ? c.expiresAt.getTime() : null,
  active: c.active,
  customers: c.customers,
  oncePerCustomer: c.oncePerCustomer,
  note: c.note,
  uses: c.uses.map((u) => ({ email: u.email, orderId: u.orderId, at: u.at?.getTime() })),
  sent: c.sent.map((s) => ({ email: s.email, lang: s.lang, at: s.at?.getTime() })),
  createdAt: c.createdAt?.getTime(),
});

const invalid = (res, error) =>
  res.status(400).json({ error: 'Please check the fields.', fields: z.flattenError(error).fieldErrors });

const duplicate = (res) => res.status(409).json({ error: 'A coupon with this code already exists.', fields: { code: ['A coupon with this code already exists.'] } });

async function findById(id) {
  return mongoose.isValidObjectId(id) ? Coupon.findById(id) : null;
}

router.get('/coupons', async (req, res) => {
  const coupons = await Coupon.find().sort({ createdAt: -1 });
  res.json({ coupons: coupons.map(forAdmin) });
});

router.post('/coupons', async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const data = { ...parsed.data, customers: [...new Set(parsed.data.customers)] };
  if (!data.code) {
    do data.code = randomCode();
    while (await Coupon.exists({ code: data.code }));
  } else if (await Coupon.exists({ code: data.code })) {
    return duplicate(res);
  }
  try {
    const coupon = await Coupon.create(data);
    res.status(201).json({ coupon: forAdmin(coupon) });
  } catch (err) {
    if (err.code === 11000) return duplicate(res);
    throw err;
  }
});

router.patch('/coupons/:id', async (req, res) => {
  const coupon = await findById(req.params.id);
  if (!coupon) return res.status(404).json({ error: 'This coupon no longer exists.' });
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const changes = { ...parsed.data };
  if (changes.code === '') delete changes.code; // keep the current code
  if (changes.code && changes.code !== coupon.code && (await Coupon.exists({ code: changes.code }))) return duplicate(res);
  if (changes.customers) changes.customers = [...new Set(changes.customers)];
  // A percentage check needs the final type and value together.
  const next = { type: changes.type ?? coupon.type, value: changes.value ?? coupon.value };
  if (!checkPercent(next)) return res.status(400).json({ error: 'A percentage can’t be over 100.', fields: { value: ['A percentage can’t be over 100.'] } });
  coupon.set(changes);
  try {
    await coupon.save();
  } catch (err) {
    if (err.code === 11000) return duplicate(res);
    throw err;
  }
  res.json({ coupon: forAdmin(coupon) });
});

router.delete('/coupons/:id', async (req, res) => {
  const coupon = await findById(req.params.id);
  if (!coupon) return res.status(404).json({ error: 'This coupon no longer exists.' });
  await coupon.deleteOne();
  res.status(204).end();
});

/* ---------- Emailing a code ---------- */

const sendSchema = z.object({
  emails: z.array(email).min(1).max(200),
  lang: z.enum(['sq', 'en']).default('sq'),
  message: z.string().trim().max(1000).default(''),
});

router.post('/coupons/:id/send', async (req, res) => {
  const coupon = await findById(req.params.id);
  if (!coupon) return res.status(404).json({ error: 'This coupon no longer exists.' });
  const parsed = sendSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const { lang, message } = parsed.data;
  const emails = [...new Set(parsed.data.emails)];

  // A personal code only works for its own customers: emailing it to anyone else would disappoint them.
  if (coupon.customers.length) {
    const outside = emails.filter((e) => !coupon.customers.includes(e));
    if (outside.length) {
      return res.status(400).json({ error: `This code is only for its own customers. Add ${outside.join(', ')} to it first.` });
    }
  }
  if (!coupon.active) return res.status(400).json({ error: 'This coupon is switched off. Switch it on before sending it.' });
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    return res.status(400).json({ error: 'This coupon has expired. Change its end date before sending it.' });
  }

  // One email per customer, so nobody sees the others' addresses.
  const { subject, html, text } = couponGiftEmail(coupon, { lang, message });
  const sent = [];
  const failed = [];
  for (const to of emails) {
    try {
      await sendMail({ to, subject, html, text });
      sent.push({ email: to, lang, at: new Date() });
    } catch (err) {
      console.error(`Coupon ${coupon.code}: could not email ${to}: ${err.message}`);
      failed.push(to);
    }
  }
  if (sent.length) {
    coupon.sent.push(...sent);
    await coupon.save();
  }
  console.log(`Coupon ${coupon.code} emailed to ${sent.length} of ${emails.length}`);
  res.status(failed.length && !sent.length ? 502 : 200).json({
    ...(failed.length && !sent.length ? { error: 'The emails could not be sent. Check the email settings.' } : {}),
    sent: sent.map((s) => s.email),
    failed,
    coupon: forAdmin(coupon),
  });
});

export default router;
