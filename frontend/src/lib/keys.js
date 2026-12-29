import { load, remove, save } from './storage.js';
import { dataKey } from './db.js';
import { itemKey } from './personalize.js';

export const KEYS = {
  users: 'trisori:users',
  session: 'trisori:session',
  cart: (owner) => `trisori:cart:${owner}`,
  orders: (email) => dataKey(`orders:${email}`),
  address: (email) => dataKey(`address:${email}`),
  me: dataKey('me'),
};

export const GUEST = 'guest';

export function mergeGuestCartInto(email) {
  const guest = load(KEYS.cart(GUEST), []);
  if (!guest.length) return;
  const mine = load(KEYS.cart(email), []);
  for (const item of guest) {
    const existing = mine.find((i) => itemKey(i) === itemKey(item));
    if (existing) existing.qty = Math.min(10, existing.qty + item.qty);
    else mine.push(item);
  }
  save(KEYS.cart(email), mine);
  remove(KEYS.cart(GUEST));
}
