import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { verifyPassword } from './password.js';

const SESSION_HOURS = 5;

export const passwordMatches = (password) => verifyPassword(password, env.adminPasswordHash);

export const adminConfigured = () => Boolean(env.adminPasswordHash);

export const isAdminEmail = (email) => String(email ?? '').trim().toLowerCase() === env.adminEmail;

const secret = env.adminTokenSecret || randomBytes(32).toString('hex');
if (!env.adminTokenSecret) {
  console.warn('ADMIN_TOKEN_SECRET is not set: everyone is signed out whenever the server restarts.');
}

const sign = (data) => createHmac('sha256', secret).update(data).digest('base64url');

function makeToken(claims, ms) {
  const expiresAt = Date.now() + ms;
  const payload = Buffer.from(JSON.stringify({ ...claims, exp: expiresAt })).toString('base64url');
  return { token: `${payload}.${sign(payload)}`, expiresAt };
}

export const issueToken = () => makeToken({ sub: 'admin', role: 'admin', email: env.adminEmail }, SESSION_HOURS * 3600_000);
export const issueCustomerToken = (email) => makeToken({ sub: email, role: 'customer', email }, SESSION_HOURS * 3600_000);

export function readToken(token) {
  const [payload, signature] = String(token ?? '').split('.');
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (!Number.isFinite(claims.exp) || claims.exp <= Date.now()) return null;
    if (claims.sub === 'admin') return { ...claims, role: 'admin', email: env.adminEmail };
    return claims.role === 'customer' && claims.email ? claims : null;
  } catch {
    return null;
  }
}

const bearer = (req) => req.get('authorization')?.replace(/^Bearer\s+/i, '');

export function requireAdmin(req, res, next) {
  if (!adminConfigured()) {
    return res.status(503).json({ error: 'The admin password is not set up on the server (ADMIN_PASSWORD_HASH).' });
  }
  const claims = readToken(bearer(req));
  if (claims?.role !== 'admin') return res.status(401).json({ error: 'Please sign in again.' });
  req.auth = claims;
  next();
}

export function requireSignedIn(req, res, next) {
  const claims = readToken(bearer(req));
  if (!claims) return res.status(401).json({ error: 'Please sign in again.' });
  req.auth = claims;
  next();
}

export function optionalCustomer(req, res, next) {
  const claims = readToken(bearer(req));
  req.auth = claims?.role === 'customer' ? claims : null;
  next();
}

export function requireCustomer(req, res, next) {
  const claims = readToken(bearer(req));
  if (claims?.role !== 'customer') return res.status(401).json({ error: 'Please sign in again.' });
  req.auth = claims;
  next();
}
