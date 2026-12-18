import { load, remove, save } from './storage.js';
import { itemKey } from './personalize.js';

// Storage keys. A visitor who isn't signed in has a "guest" bag.
export const KEYS = {
  users: 'trisori:users',
  session: 'trisori:session',
  cart: (owner) => `trisori:cart:${owner}`,
  orders: (email) => `trisori:orders:${email}`,
  address: (email) => `trisori:address:${email}`,
};

export const GUEST = 'guest';

// When a guest signs in, move anything in their bag into their account's bag.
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
