// Admin reads across all customers. For now that means every customer's data saved in this
// browser; with the backend this becomes a few API calls.
import { KEYS } from '../lib/keys.js';
import { keysWithPrefix, read, write } from '../lib/db.js';
import { isCancelled, withStatus } from '../lib/orders.js';
import { retakeStock, returnStock } from '../lib/catalog.js';

const ORDERS_PREFIX = KEYS.orders('');

export function getAllOrders() {
  const users = read(KEYS.users, {});
  return keysWithPrefix(ORDERS_PREFIX)
    .flatMap((key) => {
      const email = key.slice(ORDERS_PREFIX.length);
      const customer = { email, name: users[email]?.name ?? email };
      return read(key, []).map((order) => ({ ...order, customer }));
    })
    .sort((a, b) => b.createdAt - a.createdAt);
}

// Cancelling puts the order's pieces back in stock; reopening a cancelled order takes them again.
export function setOrderStatus(email, orderId, status) {
  const key = KEYS.orders(email);
  const order = read(key, []).find((o) => o.id === orderId);
  if (!order) return;
  const wasCancelled = isCancelled(order);
  if (status === 'cancelled' && !wasCancelled) returnStock(order.items);
  if (status !== 'cancelled' && wasCancelled) retakeStock(order.items);
  write(
    key,
    read(key, []).map((o) => (o.id === orderId ? withStatus(o, status) : o))
  );
}

export const getCustomerCount = () => Object.keys(read(KEYS.users, {})).length;
