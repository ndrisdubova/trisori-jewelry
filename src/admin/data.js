// Admin reads across all customers. With the server these come from the database (fetched by
// refreshAdminData and kept in this browser's store); without it, from every customer's data
// saved in this browser.
import { KEYS } from '../lib/keys.js';
import { ONLINE, dataKey, keysWithPrefix, read, write } from '../lib/db.js';
import { isCancelled, withStatus } from '../lib/orders.js';
import { refreshCatalog, retakeStock, returnStock } from '../lib/catalog.js';
import { refreshMessages } from '../lib/messages.js';
import { refreshSubscribers } from '../lib/newsletter.js';
import { refreshSettings } from '../lib/settings.js';
import { adminApi } from './server.js';

const ORDERS_KEY = dataKey('admin-orders');
const CUSTOMERS_KEY = dataKey('customers');
const NONE = [];

export function getAllOrders() {
  if (ONLINE) return read(ORDERS_KEY, NONE);
  const prefix = KEYS.orders('');
  const users = read(KEYS.users, {});
  return keysWithPrefix(prefix)
    .flatMap((key) => {
      const email = key.slice(prefix.length);
      const customer = { email, name: users[email]?.name ?? email };
      return read(key, []).map((order) => ({ ...order, customer }));
    })
    .sort((a, b) => b.createdAt - a.createdAt);
}

// Cancelling puts the order's pieces back in stock; reopening a cancelled order takes them again.
// (With the server, it does that.)
export async function setOrderStatus(email, orderId, status) {
  if (ONLINE) {
    const { order } = await adminApi(`/admin/orders/${orderId}`, { method: 'PATCH', body: { status } });
    write(
      ORDERS_KEY,
      getAllOrders().map((o) => (o.id === orderId ? order : o))
    );
    refreshCatalog().catch(() => {}); // stock may have changed
    return;
  }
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

// Customer accounts: [{ name, email, createdAt, photo }].
export function getCustomers() {
  if (ONLINE) return read(CUSTOMERS_KEY, NONE);
  return Object.values(read(KEYS.users, {}) ?? {}).filter((u) => u?.email && u.email !== 'admin@trisori.com');
}

export const getCustomerCount = () => getCustomers().length;

// Everything the admin pages show, fresh from the server. Throws if the server can't be reached
// or the admin's server sign-in has ended (the pages keep showing the last copy).
export async function refreshAdminData() {
  if (!ONLINE) return;
  await Promise.all([
    adminApi('/admin/orders').then(({ orders }) => write(ORDERS_KEY, orders)),
    adminApi('/admin/customers').then(({ customers }) => write(CUSTOMERS_KEY, customers)),
    refreshMessages(),
    refreshSubscribers(),
    refreshCatalog(),
    refreshSettings(),
  ]);
}
