// Customer accounts (and the admin's sign-in on the website's normal sign-in page):
//   POST  /api/auth/signup   { name, email, password } → { token, expiresAt, user }
//   POST  /api/auth/login    { email, password }       → { token, expiresAt, user, role }
//   GET   /api/auth/me                                  → { user, address }
//   PATCH /api/auth/me       { name, photo }           → { user }
import { createHash, timingSafeEqual } from 'node:crypto';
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
import { User } from '../models/User.js';
import { MAX_FAILS, clearFails, lockedFor, recordFail } from '../models/LoginGuard.js';

const router = Router();

// Per account: 4 wrong passwords in a row lock it for 5 minutes (models/LoginGuard.js).
// Per visitor, as well: at most 30 wrong passwords per 15 minutes, whichever accounts they try.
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

const email = z.email().max(254).transform((e) => e.trim().toLowerCase());
const signupSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email,
  password: z.string().min(6).max(200),
});
const loginSchema = z.object({ email, password: z.string().min(1).max(200) });

// A profile photo: a small JPEG data URL (the website makes them about 30 KB).
const photo = z
  .string()
  .max(400_000)
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)
  .nullable();
const profileSchema = z.object({ name: z.string().trim().min(1).max(120), photo: photo.optional() });

// The admin's profile (name, photo) lives in the users collection too, without a password.
export async function adminProfile() {
  return (
    (await User.findOne({ email: env.adminEmail })) ??
    (await User.create({ email: env.adminEmail, name: 'Administrator', role: 'admin' }))
  );
}

// A password copied from a browser account: salted SHA-256, as the website used to make it.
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
  if (isAdminEmail(address) || (await User.exists({ email: address }))) {
    return res.status(409).json({ error: 'An account with this email already exists.', reason: 'exists' });
  }
  try {
    const user = await User.create({ name, email: address, passwordHash: await hashPassword(password) });
    res.status(201).json({ ...issueCustomerToken(user.email), user: user.toPublic(), role: 'customer' });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'An account with this email already exists.', reason: 'exists' });
    throw err;
  }
});

router.post('/login', loginLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please enter your email and password.' });
  const { email: address, password } = parsed.data;

  const minutes = await lockedFor(address);
  if (minutes) return locked(res, minutes);
  // Unknown emails count too, so trying doesn't reveal which emails have accounts.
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
    return res.json({ ...issueToken(), user: profile.toPublic(), role: 'admin' });
  }

  const user = await User.findOne({ email: address, role: 'customer' });
  if (!user) return wrong();
  if (user.passwordHash) {
    if (!(await verifyPassword(password, user.passwordHash))) return wrong();
  } else if (legacyMatches(user, password)) {
    // Upgrade the copied password to scrypt now that we know it.
    user.passwordHash = await hashPassword(password);
    user.legacy = undefined;
    await user.save();
  } else {
    return wrong();
  }
  await clearFails(address);
  res.json({ ...issueCustomerToken(user.email), user: user.toPublic(), role: 'customer' });
});

router.get('/me', requireSignedIn, async (req, res) => {
  const user = req.auth.role === 'admin' ? await adminProfile() : await User.findOne({ email: req.auth.email });
  if (!user) return res.status(401).json({ error: 'Please sign in again.' });
  res.json({ user: user.toPublic(), address: user.address ?? null, role: req.auth.role });
});

router.patch('/me', requireSignedIn, async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please check your details.', fields: z.flattenError(parsed.error).fieldErrors });
  const user = req.auth.role === 'admin' ? await adminProfile() : await User.findOne({ email: req.auth.email });
  if (!user) return res.status(401).json({ error: 'Please sign in again.' });
  user.name = parsed.data.name;
  if (parsed.data.photo !== undefined) user.photo = parsed.data.photo;
  await user.save();
  res.json({ user: user.toPublic() });
});

export default router;
