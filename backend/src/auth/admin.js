// The admin's sign-in on the server: the password is checked against a scrypt hash from .env,
// and a signed token (valid 8 hours) is given back. Admin routes require that token.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { verifyPassword } from './password.js';

const TOKEN_HOURS = 8;

export const passwordMatches = (password) => verifyPassword(password, env.adminPasswordHash);

export const adminConfigured = () => Boolean(env.adminPasswordHash);

// Without ADMIN_TOKEN_SECRET a random one is used: tokens then stop working when the server restarts.
const secret = env.adminTokenSecret || randomBytes(32).toString('hex');
if (!env.adminTokenSecret) {
  console.warn('ADMIN_TOKEN_SECRET is not set: the admin is signed out of the server whenever it restarts.');
}

const sign = (data) => createHmac('sha256', secret).update(data).digest('base64url');

export function issueToken() {
  const expiresAt = Date.now() + TOKEN_HOURS * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ sub: 'admin', exp: expiresAt })).toString('base64url');
  return { token: `${payload}.${sign(payload)}`, expiresAt };
}

function tokenIsValid(token) {
  const [payload, signature] = String(token ?? '').split('.');
  if (!payload || !signature) return false;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false;
  try {
    const { sub, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return sub === 'admin' && Number.isFinite(exp) && exp > Date.now();
  } catch {
    return false;
  }
}

// Middleware for admin routes: "Authorization: Bearer <token>".
export function requireAdmin(req, res, next) {
  if (!adminConfigured()) {
    return res.status(503).json({ error: 'The admin password is not set up on the server (ADMIN_PASSWORD_HASH).' });
  }
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!tokenIsValid(token)) return res.status(401).json({ error: 'Please sign in again.' });
  next();
}
