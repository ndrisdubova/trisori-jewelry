import { randomBytes } from 'node:crypto';
import { query } from '../config/db.js';

export const newUnsubscribeToken = () => randomBytes(16).toString('hex');

export const subscriberPublic = (r) => ({ email: r.email, subscribedAt: r.subscribed_at, source: r.source });

export async function addSubscriber({ email, subscribedAt = Date.now(), source = 'footer' }) {
  await query('DELETE FROM email_optouts WHERE email = ?', [email]);
  const result = await query(
    'INSERT IGNORE INTO subscribers (email, subscribed_at, source, unsubscribe_token) VALUES (?, ?, ?, ?)',
    [email, subscribedAt, source, newUnsubscribeToken()]
  );
  return result.affectedRows > 0;
}

export const listSubscribers = async () =>
  (await query('SELECT * FROM subscribers ORDER BY subscribed_at DESC')).map(subscriberPublic);

export async function fillUnsubscribeTokens() {
  const missing = await query('SELECT email FROM subscribers WHERE unsubscribe_token IS NULL');
  for (const { email } of missing) {
    await query('UPDATE subscribers SET unsubscribe_token = ? WHERE email = ? AND unsubscribe_token IS NULL', [
      newUnsubscribeToken(),
      email,
    ]);
  }
}

export async function unsubscribeByToken(token) {
  if (!/^[0-9a-f]{32}$/.test(String(token ?? ''))) return false;
  const found =
    (await query('SELECT email FROM subscribers WHERE unsubscribe_token = ? LIMIT 1', [token]))[0] ??
    (await query('SELECT email FROM newsletter_deliveries WHERE token = ? LIMIT 1', [token]))[0];
  if (!found) return false;
  const removed = await query('DELETE FROM subscribers WHERE email = ?', [found.email]);
  const optedOut = await query('INSERT IGNORE INTO email_optouts (email, created_at) VALUES (?, ?)', [found.email, Date.now()]);
  return removed.affectedRows > 0 || optedOut.affectedRows > 0;
}

export const AUDIENCES = ['subscribers', 'customers', 'everyone', 'chosen'];

const lower = (rows) => rows.map((r) => r.email.toLowerCase());

export async function audienceEmails(audience, chosen = [], run = query) {
  const optedOut = new Set(lower(await run('SELECT email FROM email_optouts')));
  let emails = [];
  if (audience === 'subscribers' || audience === 'everyone') emails.push(...lower(await run('SELECT email FROM subscribers')));
  if (audience === 'customers' || audience === 'everyone') {
    emails.push(...lower(await run("SELECT email FROM users WHERE role = 'customer'")));
  }
  if (audience === 'chosen') emails = chosen.map((e) => e.toLowerCase());
  return [...new Set(emails)].filter((e) => !optedOut.has(e));
}
