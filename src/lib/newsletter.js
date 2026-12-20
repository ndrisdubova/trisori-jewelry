// Newsletter sign-ups (Admin → Newsletter). With the server they are saved in the database;
// without it, in this browser.
import { EMAIL_RE } from './format.js';
import { ONLINE, dataKey, read, write } from './db.js';
import { api } from './api.js';
import { adminApi } from '../admin/server.js';

const KEY = dataKey('newsletter');
const NONE = [];

export const NEWSLETTER_KEY = KEY;
export const getSubscribers = () => read(KEY, NONE);

// Returns 'subscribed' or 'already'. Throws with a message for an invalid email.
export async function subscribe(email, source = 'footer') {
  const clean = email.trim().toLowerCase();
  if (!EMAIL_RE.test(clean)) throw new Error('Please enter a valid email address.');
  if (ONLINE) {
    try {
      return (await api('/newsletter', { method: 'POST', body: { email: clean, source } })).result;
    } catch (err) {
      throw new Error(
        err.status ? 'Something went wrong. Please try again.' : 'We couldn’t reach our server. Please check your connection and try again.',
        { cause: err }
      );
    }
  }
  await new Promise((r) => setTimeout(r, 400));
  const list = getSubscribers();
  if (list.some((s) => s.email === clean)) return 'already';
  write(KEY, [{ email: clean, subscribedAt: Date.now(), source }, ...list]);
  return 'subscribed';
}

export async function refreshSubscribers() {
  if (ONLINE) write(KEY, (await adminApi('/admin/newsletter')).subscribers);
}

export async function unsubscribe(email) {
  if (ONLINE) {
    write(KEY, (await adminApi(`/admin/newsletter/${encodeURIComponent(email)}`, { method: 'DELETE' })).subscribers);
    return;
  }
  write(KEY, getSubscribers().filter((s) => s.email !== email));
}

export function subscribersCsv(list = getSubscribers()) {
  const rows = [['email', 'subscribed_at', 'source'], ...list.map((s) => [s.email, new Date(s.subscribedAt).toISOString(), s.source])];
  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
}
