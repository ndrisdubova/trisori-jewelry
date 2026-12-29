import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  adminConfigured,
  isAdminEmail,
  issueCustomerToken,
  issueToken,
  passwordMatches,
  requireSignedIn,
} from '../auth/admin.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { isDuplicate, query } from '../config/db.js';
import { findUser, userPublic } from '../models/User.js';
import { sendMail } from '../mail/mailer.js';
import { passwordResetEmail } from '../mail/templates/passwordReset.js';
import { MAX_FAILS, clearFails, lockedFor, recordFail } from '../models/LoginGuard.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait 15 minutes and try again.', reason: 'too_many' },
});
const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many new accounts from this address. Please try again later.' },
});

const forgotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait 15 minutes and try again.', reason: 'too_many' },
});

const RESET_MINUTES = 60;
const sha256 = (value) => createHash('sha256').update(value, 'utf8').digest('hex');

const email = z.email().max(254).transform((e) => e.trim().toLowerCase());
const signupSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email,
  password: z.string().min(6).max(200),
});
const loginSchema = z.object({ email, password: z.string().min(1).max(200) });
const forgotSchema = z.object({ email });
const resetSchema = z.object({
  email,
  token: z.string().min(20).max(200),
  password: z.string().min(6).max(200),
});

const photo = z
  .string()
  .max(400_000)
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)
  .nullable();
const profileSchema = z.object({ name: z.string().trim().min(1).max(120), photo: photo.optional() });

export async function adminProfile() {
  const existing = await findUser(env.adminEmail);
  if (existing) return existing;
  await query("INSERT IGNORE INTO users (email, name, role, created_at) VALUES (?, 'Administrator', 'admin', ?)", [
    env.adminEmail,
    Date.now(),
  ]);
  return findUser(env.adminEmail);
}

function legacyMatches(user, password) {
  if (!user.legacy?.salt || !user.legacy?.hash) return false;
  const actual = Buffer.from(createHash('sha256').update(`${user.legacy.salt}:${password}`, 'utf8').digest('hex'));
  const expected = Buffer.from(user.legacy.hash);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function locked(res, minutes) {
  return res.status(429).json({
    error: `Too many wrong passwords. Please wait ${minutes} minutes and try again.`,
    reason: 'locked',
    minutes,
    maxFails: MAX_FAILS,
  });
}

router.post('/signup', signupLimiter, async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please check your details.', fields: z.flattenError(parsed.error).fieldErrors });
  const { name, email: address, password } = parsed.data;
  if (isAdminEmail(address) || (await findUser(address))) {
    return res.status(409).json({ error: 'An account with this email already exists.', reason: 'exists' });
  }
  try {
    const createdAt = Date.now();
    await query("INSERT INTO users (email, name, role, password_hash, created_at) VALUES (?, ?, 'customer', ?, ?)", [
      address,
      name,
      await hashPassword(password),
      createdAt,
    ]);
    const user = { name, email: address, createdAt, photo: null };
    res.status(201).json({ ...issueCustomerToken(user.email), user: userPublic(user), role: 'customer' });
  } catch (err) {
    if (isDuplicate(err)) return res.status(409).json({ error: 'An account with this email already exists.', reason: 'exists' });
    throw err;
  }
});

router.post('/login', loginLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please enter your email and password.' });
  const { email: address, password } = parsed.data;

  const minutes = await lockedFor(address);
  if (minutes) return locked(res, minutes);
  const wrong = async () => {
    const nowLocked = await recordFail(address);
    if (nowLocked) return locked(res, nowLocked);
    return res.status(401).json({ error: 'Incorrect email or password.', reason: 'wrong' });
  };

  if (isAdminEmail(address)) {
    if (!adminConfigured()) return res.status(503).json({ error: 'The admin password is not set up on the server.' });
    if (!(await passwordMatches(password))) return wrong();
    await clearFails(address);
    const profile = await adminProfile();
    return res.json({ ...issueToken(), user: userPublic(profile), role: 'admin' });
  }

  const user = await findUser(address, 'customer');
  if (!user) return wrong();
  if (user.passwordHash) {
    if (!(await verifyPassword(password, user.passwordHash))) return wrong();
  } else if (legacyMatches(user, password)) {
    await query('UPDATE users SET password_hash = ?, legacy_salt = NULL, legacy_hash = NULL WHERE id = ?', [
      await hashPassword(password),
      user.id,
    ]);
  } else {
    return wrong();
  }
  await clearFails(address);
  res.json({ ...issueCustomerToken(user.email), user: userPublic(user), role: 'customer' });
});

router.post('/forgot', forgotLimiter, async (req, res) => {
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please enter a valid email address.' });
  const address = parsed.data.email;
  const user = isAdminEmail(address) ? null : await findUser(address, 'customer');
  if (user) {
    const token = randomBytes(32).toString('base64url');
    await query('UPDATE users SET reset_token_hash = ?, reset_expires_at = ? WHERE id = ?', [
      sha256(token),
      Date.now() + RESET_MINUTES * 60_000,
      user.id,
    ]);
    const link = `${env.siteUrl}/reset-password?email=${encodeURIComponent(user.email)}&token=${token}`;
    sendMail({ to: user.email, ...passwordResetEmail({ name: user.name, link, minutes: RESET_MINUTES }) }).catch((err) =>
      console.error(`Password reset email to ${user.email} failed: ${err.message}`)
    );
  }
  res.json({ ok: true });
});

router.post('/reset', loginLimiter, async (req, res) => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please check your details.', fields: z.flattenError(parsed.error).fieldErrors });
  const { email: address, token, password } = parsed.data;
  const user = await findUser(address, 'customer');
  const saved = Buffer.from(user?.reset?.tokenHash ?? '');
  const given = Buffer.from(sha256(token));
  const valid =
    user?.reset?.expiresAt > Date.now() && saved.length === given.length && timingSafeEqual(saved, given);
  if (!valid) {
    return res.status(400).json({ error: 'This link is no longer valid. Please ask for a new one.', reason: 'invalid_link' });
  }
  await query(
    'UPDATE users SET password_hash = ?, legacy_salt = NULL, legacy_hash = NULL, reset_token_hash = NULL, reset_expires_at = NULL WHERE id = ?',
    [await hashPassword(password), user.id]
  );
  await clearFails(address);
  res.json({ ...issueCustomerToken(user.email), user: userPublic(user), role: 'customer' });
});

router.get('/me', requireSignedIn, async (req, res) => {
  const user = req.auth.role === 'admin' ? await adminProfile() : await findUser(req.auth.email);
  if (!user) return res.status(401).json({ error: 'Please sign in again.' });
  res.json({ user: userPublic(user), address: user.address ?? null, role: req.auth.role });
});

router.patch('/me', requireSignedIn, async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please check your details.', fields: z.flattenError(parsed.error).fieldErrors });
  const user = req.auth.role === 'admin' ? await adminProfile() : await findUser(req.auth.email);
  if (!user) return res.status(401).json({ error: 'Please sign in again.' });
  user.name = parsed.data.name;
  if (parsed.data.photo !== undefined) user.photo = parsed.data.photo;
  await query('UPDATE users SET name = ?, photo = ? WHERE id = ?', [user.name, user.photo ?? null, user.id]);
  res.json({ user: userPublic(user) });
});

export default router;
