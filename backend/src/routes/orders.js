import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { isDuplicate, query, transaction } from '../config/db.js';
import { requireAdmin, requireCustomer } from '../auth/admin.js';
import { sendMail } from '../mail/mailer.js';
import { emailCustomerStatus } from '../mail/orderEmails.js';
import { newOrderEmail } from '../mail/templates/newOrder.js';
import { couponProblem, findCouponByCode } from '../models/Coupon.js';
import {
  ORDER_COLUMNS,
  STATUSES,
  giveBackStock,
  isCancelled,
  orderFromRow,
  orderLines,
  orderPublic,
  orderRow,
  retakeStock,
  saveStatus,
  withStatus,
} from '../models/Order.js';
import { productFromRow } from '../models/Product.js';
import { findUser } from '../models/User.js';

const router = Router();

const text = (max) => z.string().trim().max(max);
const MAX_PER_ORDER = 10;

const orderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: text(100).min(1),
        qty: z.number().int().min(1).max(MAX_PER_ORDER),
        personalization: z.object({ text: text(30).min(1), font: text(30).min(1) }).nullish(),
      })
    )
    .min(1)
    .max(50),
  address: z.object({
    fullName: text(120).min(1),
    phone: text(40).min(5),
    street: text(200).min(1),
    city: text(100).min(1),
    notes: text(500).optional().default(''),
  }),
  couponCode: text(40).nullish(),
});

const placeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many orders from this address. Please try again later.' },
});

class Reply extends Error {
  constructor(status, body) {
    super(body.error);
    this.reply = { status, body };
  }
}

const round = (n) => Math.round(n * 100) / 100;
const computeDiscount = (coupon, subtotal) => {
  if (!coupon || subtotal <= 0) return 0;
  const raw = coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  return round(Math.min(raw, subtotal));
};
const newId = () => `TR${Math.floor(100000 + Math.random() * 900000)}`;
const tracked = (p) => Number.isFinite(p?.stock);

async function emailOwner(order) {
  if (!env.ownerEmail && env.smtp.host) {
    console.error('OWNER_EMAIL is not set: the new order email has nowhere to go.');
    return;
  }
  try {
    const { subject, html, text: plain } = newOrderEmail(order);
    await sendMail({
      to: env.ownerEmail || 'owner@example.com',
      subject,
      html,
      text: plain,
      replyTo: `${order.customer.name.replace(/["<>]/g, '')} <${order.customer.email}>`,
    });
    console.log(`New order email sent for ${order.id}`);
  } catch (err) {
    console.error(`Order ${order.id}: the owner could not be emailed: ${err.message}`);
  }
}

async function insertOrder(conn, order) {
  for (let tries = 0; ; tries += 1) {
    try {
      await conn.query(`INSERT INTO orders ${ORDER_COLUMNS} VALUES (?)`, [orderRow(order)]);
      return order;
    } catch (err) {
      if (!isDuplicate(err) || tries >= 20) throw err;
      order.id = newId();
    }
  }
}

router.post('/orders', placeLimiter, requireCustomer, async (req, res) => {
  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order.', fields: z.flattenError(parsed.error).fieldErrors });
  }
  const { items, address, couponCode } = parsed.data;
  const email = req.auth.email;
  const user = await findUser(email);
  if (!user) return res.status(401).json({ error: 'Please sign in again.' });

  let order;
  try {
    order = await transaction(async (conn) => {
      const ids = [...new Set(items.map((i) => i.productId))];
      const [rows] = await conn.query('SELECT * FROM products WHERE id IN (?) FOR UPDATE', [ids]);
      const products = new Map(rows.map((r) => [r.id, productFromRow(r)]));
      const missing = ids.filter((id) => !products.has(id));
      if (missing.length) {
        throw new Reply(409, { error: 'A piece in your order is no longer available.', reason: 'missing', missing });
      }
      for (const i of items) {
        const p = products.get(i.productId);
        if (p.personalize && !i.personalization) throw new Reply(400, { error: `${p.name} needs your words and a font.` });
        if (p.personalize && i.personalization.text.length > (p.personalize.maxLength ?? 30)) {
          throw new Reply(400, { error: `The words for ${p.name} are too long.` });
        }
      }
      const lines = items.map(({ productId, qty, personalization }) => {
        const p = products.get(productId);
        return {
          productId,
          qty,
          name: p.name,
          price: p.price,
          image: p.image,
          material: p.material,
          ...(p.personalize && personalization ? { personalization } : {}),
        };
      });
      const subtotal = round(lines.reduce((sum, l) => sum + l.price * l.qty, 0));

      let coupon = null;
      if (couponCode) {
        coupon = await findCouponByCode(couponCode, conn);
        const problem = coupon ? couponProblem(coupon, email, subtotal) : { reason: 'invalid' };
        if (problem) throw new Reply(422, { error: 'This promo code can’t be used.', ...problem });
      }
      const discount = computeDiscount(coupon, subtotal);

      const wanted = new Map();
      for (const l of lines) wanted.set(l.productId, (wanted.get(l.productId) ?? 0) + l.qty);
      const short = [...wanted]
        .filter(([id, qty]) => tracked(products.get(id)) && products.get(id).stock < qty)
        .map(([id]) => ({ id, name: products.get(id).name, stock: Math.max(0, products.get(id).stock) }));
      if (short.length) throw new Reply(409, { error: 'Not enough in stock.', reason: 'stock', short });
      for (const [id, qty] of wanted) {
        if (tracked(products.get(id))) await conn.query('UPDATE products SET stock = stock - ? WHERE id = ?', [qty, id]);
      }

      const placed = await insertOrder(conn, {
        id: newId(),
        email,
        customerName: user.name,
        createdAt: Date.now(),
        status: 'placed',
        history: [],
        cancelledAt: null,
        items: lines,
        subtotal,
        discount,
        coupon: coupon ? { code: coupon.code, type: coupon.type, value: coupon.value, minSubtotal: coupon.minSubtotal ?? 0 } : null,
        delivery: 0,
        total: round(subtotal - discount),
        payment: 'cash',
        address,
      });

      if (coupon && discount > 0) {
        await conn.query('INSERT INTO coupon_uses (coupon_id, email, order_id, used_at) VALUES (?, ?, ?, ?)', [
          coupon.id,
          email,
          placed.id,
          placed.createdAt,
        ]);
      }
      await conn.query('UPDATE users SET address = ? WHERE id = ?', [JSON.stringify(address), user.id]);
      return placed;
    });
  } catch (err) {
    if (err instanceof Reply) return res.status(err.reply.status).json(err.reply.body);
    throw err;
  }

  res.status(201).json({ order: orderPublic(order) });
  emailOwner(orderPublic(order, { withCustomer: true }));
  emailCustomerStatus(order);
});

router.get('/orders/mine', requireCustomer, async (req, res) => {
  const rows = await query('SELECT * FROM orders WHERE email = ? ORDER BY created_at DESC', [req.auth.email]);
  res.json({ orders: rows.map((r) => orderPublic(orderFromRow(r))) });
});

async function lockedOrder(conn, where, params) {
  const [rows] = await conn.query(`SELECT * FROM orders WHERE ${where} FOR UPDATE`, params);
  return rows[0] ? orderFromRow(rows[0]) : null;
}

router.post('/orders/:id/cancel', requireCustomer, async (req, res) => {
  let changed = false;
  let order;
  try {
    order = await transaction(async (conn) => {
      const current = await lockedOrder(conn, 'id = ? AND email = ?', [req.params.id, req.auth.email]);
      if (!current) throw new Reply(404, { error: 'Order not found.' });
      if (isCancelled(current)) return current;
      if (!['placed', 'confirmed'].includes(current.status)) {
        throw new Reply(409, { error: 'This order is already being prepared and can’t be cancelled.' });
      }
      const next = withStatus(current, 'cancelled');
      await saveStatus(conn, next);
      await giveBackStock(conn, orderLines(next));
      changed = true;
      return next;
    });
  } catch (err) {
    if (err instanceof Reply) return res.status(err.reply.status).json(err.reply.body);
    throw err;
  }
  res.json({ order: orderPublic(order) });
  if (changed) emailCustomerStatus(order);
});

router.get('/admin/orders', requireAdmin, async (req, res) => {
  const rows = await query('SELECT * FROM orders ORDER BY created_at DESC');
  res.json({ orders: rows.map((r) => orderPublic(orderFromRow(r), { withCustomer: true })) });
});

router.patch('/admin/orders/:id', requireAdmin, async (req, res) => {
  const parsed = z.object({ status: z.enum(STATUSES) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Unknown status.' });
  const { status } = parsed.data;
  let changed = false;
  let order;
  try {
    order = await transaction(async (conn) => {
      const current = await lockedOrder(conn, 'id = ?', [req.params.id]);
      if (!current) throw new Reply(404, { error: 'Order not found.' });
      const wasCancelled = isCancelled(current);
      if (status === 'cancelled' && !wasCancelled) await giveBackStock(conn, orderLines(current));
      if (status !== 'cancelled' && wasCancelled) await retakeStock(conn, orderLines(current));
      changed = current.status !== status;
      const next = withStatus(current, status);
      await saveStatus(conn, next);
      return next;
    });
  } catch (err) {
    if (err instanceof Reply) return res.status(err.reply.status).json(err.reply.body);
    throw err;
  }
  const email = changed ? await emailCustomerStatus(order) : 'unchanged';
  res.json({ order: orderPublic(order, { withCustomer: true }), email });
});

export default router;
