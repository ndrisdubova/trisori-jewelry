import { fromJson, one } from '../config/db.js';

export function userFromRow(r) {
  if (!r) return null;
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    role: r.role,
    passwordHash: r.password_hash,
    legacy: r.legacy_salt && r.legacy_hash ? { salt: r.legacy_salt, hash: r.legacy_hash } : null,
    reset: r.reset_token_hash ? { tokenHash: r.reset_token_hash, expiresAt: r.reset_expires_at } : null,
    photo: r.photo ?? null,
    address: fromJson(r.address),
    createdAt: r.created_at,
  };
}

export const userPublic = (u) => ({ name: u.name, email: u.email, createdAt: u.createdAt, photo: u.photo ?? null });

export async function findUser(email, role) {
  const row = role
    ? await one('SELECT * FROM users WHERE email = ? AND role = ?', [email, role])
    : await one('SELECT * FROM users WHERE email = ?', [email]);
  return userFromRow(row);
}
