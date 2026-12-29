import { fromJson, query } from '../config/db.js';

function couponFromRow(r) {
  return {
    id: r.id,
    code: r.code,
    type: r.type,
    value: r.value,
    minSubtotal: r.min_subtotal ?? 0,
    maxUses: r.max_uses ?? null,
    expiresAt: r.expires_at ?? null,
    active: Boolean(r.active),
    customers: fromJson(r.customers, []),
    oncePerCustomer: Boolean(r.once_per_customer),
    note: r.note ?? '',
    createdAt: r.created_at,
    uses: [],
    sent: [],
  };
}

async function withHistory(rows, conn) {
  const coupons = rows.map(couponFromRow);
  if (!coupons.length) return coupons;
  const run = conn ? async (s, p) => (await conn.query(s, p))[0] : query;
  const ids = coupons.map((c) => c.id);
  const byId = new Map(coupons.map((c) => [c.id, c]));
  for (const u of await run('SELECT * FROM coupon_uses WHERE coupon_id IN (?) ORDER BY used_at, id', [ids])) {
    byId.get(u.coupon_id).uses.push({ email: u.email, orderId: u.order_id, at: u.used_at });
  }
  for (const s of await run('SELECT * FROM coupon_sends WHERE coupon_id IN (?) ORDER BY sent_at, id', [ids])) {
    byId.get(s.coupon_id).sent.push({ email: s.email, lang: s.lang, at: s.sent_at });
  }
  return coupons;
}

export async function findCouponByCode(code, conn) {
  const sql = `SELECT * FROM coupons WHERE code = ?${conn ? ' FOR UPDATE' : ''}`;
  const rows = conn ? (await conn.query(sql, [code.toUpperCase()]))[0] : await query(sql, [code.toUpperCase()]);
  return (await withHistory(rows, conn))[0] ?? null;
}

export async function findCouponById(id) {
  if (!/^\d{1,10}$/.test(String(id))) return null;
  return (await withHistory(await query('SELECT * FROM coupons WHERE id = ?', [Number(id)])))[0] ?? null;
}

export const listCoupons = async () =>
  withHistory(await query('SELECT * FROM coupons ORDER BY created_at DESC, id DESC'));

export const couponCodeTaken = async (code) =>
  (await query('SELECT 1 AS x FROM coupons WHERE code = ?', [code])).length > 0;

export function couponProblem(coupon, email, subtotal, { guest = false } = {}) {
  const who = String(email ?? '').trim().toLowerCase();
  if (!coupon.active) return { reason: 'invalid' };
  if (coupon.customers.length && (guest || !coupon.customers.includes(who))) return { reason: 'invalid' };
  if (coupon.expiresAt && coupon.expiresAt < Date.now()) return { reason: 'expired' };
  if (coupon.maxUses && coupon.uses.length >= coupon.maxUses) return { reason: 'used_up' };
  if (coupon.oncePerCustomer && who && coupon.uses.some((u) => u.email === who)) return { reason: 'used' };
  if (coupon.minSubtotal && subtotal < coupon.minSubtotal) return { reason: 'min_subtotal', minSubtotal: coupon.minSubtotal };
  return null;
}

export const couponPublic = (c) => ({
  code: c.code,
  type: c.type,
  value: c.value,
  minSubtotal: c.minSubtotal || 0,
  expiresAt: c.expiresAt ?? null,
});

export const couponForAdmin = (c) => ({
  id: String(c.id),
  code: c.code,
  type: c.type,
  value: c.value,
  minSubtotal: c.minSubtotal,
  maxUses: c.maxUses,
  expiresAt: c.expiresAt ?? null,
  active: c.active,
  customers: c.customers,
  oncePerCustomer: c.oncePerCustomer,
  note: c.note,
  uses: c.uses,
  sent: c.sent,
  createdAt: c.createdAt,
});
