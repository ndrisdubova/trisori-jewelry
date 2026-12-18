// Newsletter sign-ups. Kept in this browser's data store for now (Admin → Newsletter);
// move to the backend with the rest of the data.
import { EMAIL_RE } from './format.js';
import { read, write } from './db.js';

const KEY = 'trisori:newsletter';
const NONE = [];

export const NEWSLETTER_KEY = KEY;
export const getSubscribers = () => read(KEY, NONE);

// Returns 'subscribed' or 'already'. Throws with a message for an invalid email.
export async function subscribe(email, source = 'footer') {
  const clean = email.trim().toLowerCase();
  if (!EMAIL_RE.test(clean)) throw new Error('Please enter a valid email address.');
  await new Promise((r) => setTimeout(r, 400));
  const list = getSubscribers();
  if (list.some((s) => s.email === clean)) return 'already';
  write(KEY, [{ email: clean, subscribedAt: Date.now(), source }, ...list]);
  return 'subscribed';
}

export const unsubscribe = (email) => write(KEY, getSubscribers().filter((s) => s.email !== email));

export function subscribersCsv(list = getSubscribers()) {
  const rows = [['email', 'subscribed_at', 'source'], ...list.map((s) => [s.email, new Date(s.subscribedAt).toISOString(), s.source])];
  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
}
