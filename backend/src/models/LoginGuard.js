import { one, query } from '../config/db.js';

export const MAX_FAILS = 4;
export const LOCK_MINUTES = 5;
const KEEP_MS = 24 * 3600_000;

export async function lockedFor(email) {
  const g = await one('SELECT locked_until FROM login_guards WHERE email = ?', [email]);
  const ms = g?.locked_until ? g.locked_until - Date.now() : 0;
  return ms > 0 ? Math.ceil(ms / 60_000) : 0;
}

export async function recordFail(email) {
  const now = Date.now();
  await query('DELETE FROM login_guards WHERE updated_at < ?', [now - KEEP_MS]);
  await query(
    'INSERT INTO login_guards (email, fails, updated_at) VALUES (?, 1, ?) ON DUPLICATE KEY UPDATE fails = fails + 1, updated_at = ?',
    [email, now, now]
  );
  const g = await one('SELECT fails FROM login_guards WHERE email = ?', [email]);
  if ((g?.fails ?? 0) < MAX_FAILS) return 0;
  await query('UPDATE login_guards SET fails = 0, locked_until = ? WHERE email = ?', [now + LOCK_MINUTES * 60_000, email]);
  return LOCK_MINUTES;
}

export const clearFails = (email) => query('DELETE FROM login_guards WHERE email = ?', [email]);
