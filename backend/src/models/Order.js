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
  };
}

export function orderPublic(order, { withCustomer = false } = {}) {
  const { email, customerName, ...rest } = order;
  return withCustomer ? { ...rest, customer: { email, name: customerName || email } } : rest;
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
  '(id, email, customer_name, status, history, cancelled_at, items, subtotal, discount, coupon, delivery, total, payment, address, created_at)';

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
