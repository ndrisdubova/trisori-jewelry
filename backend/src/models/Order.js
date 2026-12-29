import { fromJson, toJson } from '../config/db.js';

export const STATUSES = ['placed', 'confirmed', 'preparing', 'shipping', 'delivered', 'cancelled'];
export const isCancelled = (o) => o.status === 'cancelled' || Boolean(o.cancelledAt);

export function orderFromRow(r) {
  return {
    id: r.id,
    email: r.email,
    customerName: r.customer_name,
    createdAt: r.created_at,
    status: r.status,
    history: fromJson(r.history, []),
    cancelledAt: r.cancelled_at ?? null,
    items: fromJson(r.items, []),
    subtotal: r.subtotal,
    discount: r.discount,
    coupon: fromJson(r.coupon),
    delivery: r.delivery,
    total: r.total,
    payment: r.payment,
    address: fromJson(r.address),
    guest: Boolean(r.guest),
    accessKey: r.access_key ?? null,
  };
}

export function orderPublic(order, { withCustomer = false } = {}) {
  const { email, customerName, accessKey, guest, ...rest } = order;
  return withCustomer
    ? { ...rest, guest, customer: { email, name: customerName || order.address?.fullName || email, guest } }
    : { ...rest, guest };
}

export function withStatus(order, key, at = Date.now()) {
  return {
    ...order,
    status: key,
    history: [...order.history, { key, at }],
    cancelledAt: key === 'cancelled' ? (order.cancelledAt ?? at) : null,
  };
}

export const ORDER_COLUMNS =
  '(id, email, customer_name, status, history, cancelled_at, items, subtotal, discount, coupon, delivery, total, payment, address, guest, access_key, created_at)';

export const orderRow = (o) => [
  o.id,
  o.email,
  o.customerName ?? '',
  o.status ?? 'placed',
  toJson(o.history ?? []),
  o.cancelledAt ?? null,
  toJson(o.items ?? []),
  o.subtotal,
  o.discount ?? 0,
  toJson(o.coupon ?? null),
  o.delivery ?? 0,
  o.total,
  o.payment ?? 'cash',
  toJson(o.address ?? null),
  o.guest ? 1 : 0,
  o.accessKey ?? null,
  o.createdAt,
];

export const saveStatus = (conn, o) =>
  conn.query('UPDATE orders SET status = ?, history = ?, cancelled_at = ? WHERE id = ?', [
    o.status,
    toJson(o.history),
    o.cancelledAt ?? null,
    o.id,
  ]);

export const orderLines = (order) => {
  const m = new Map();
  for (const i of order.items) m.set(i.productId, (m.get(i.productId) ?? 0) + i.qty);
  return [...m];
};

export async function giveBackStock(conn, lines) {
  for (const [id, qty] of lines) {
    await conn.query('UPDATE products SET stock = stock + ? WHERE id = ? AND stock IS NOT NULL', [qty, id]);
  }
}

export async function retakeStock(conn, lines) {
  for (const [id, qty] of lines) {
    await conn.query('UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ? AND stock IS NOT NULL', [qty, id]);
  }
}
