// Orders (mounted at /api):
//   POST  /orders                 a signed-in customer places an order → { order }
//   GET   /orders/mine            the customer's orders
//   POST  /orders/:id/cancel      the customer cancels (before it is being prepared)
//   GET   /admin/orders           every order, with its customer
//   PATCH /admin/orders/:id       the admin sets the status { status }
// Prices come from the database, not from the browser. Stock is taken when an order is placed
// and put back when it is cancelled. The owner is emailed about each new order.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAdmin, requireCustomer } from '../auth/admin.js';
import { sendMail } from '../mail/mailer.js';
import { newOrderEmail } from '../mail/templates/newOrder.js';
import { Coupon } from '../models/Coupon.js';
import { Order, STATUSES, isCancelled } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';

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

// A few orders per visitor is plenty; this stops anyone flooding the store.
const placeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many orders from this address. Please try again later.' },
});

const round = (n) => Math.round(n * 100) / 100;
const computeDiscount = (coupon, subtotal) => {
  if (!coupon || subtotal <= 0) return 0;
  const raw = coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  return round(Math.min(raw, subtotal));
};
const newId = () => `TR${Math.floor(100000 + Math.random() * 900000)}`;
const tracked = (p) => Number.isFinite(p?.stock);

// Takes stock for each piece, all or nothing. Returns the pieces there aren't enough of.
async function takeStock(wanted, products) {
  const taken = [];
  const short = [];
  for (const [id, qty] of wanted) {
    const p = products.get(id);
    if (!tracked(p)) continue;
    const { modifiedCount } = await Product.updateOne({ id, stock: { $gte: qty } }, { $inc: { stock: -qty } });
    if (modifiedCount) taken.push([id, qty]);
    else short.push(id);
  }
  if (short.length) {
    await giveBack(taken);
    const now = await Product.find({ id: { $in: short } });
    return now.map((p) => ({ id: p.id, name: p.name, stock: Math.max(0, p.stock ?? 0) }));
  }
  return [];
}

// Puts pieces back (an order cancelled, or an order that couldn't be placed).
async function giveBack(lines) {
  for (const [id, qty] of lines) {
    await Product.updateOne({ id, stock: { $type: 'number' } }, { $inc: { stock: qty } });
  }
}

// Takes them again when a cancelled order is reopened, even if that empties the stock.
async function retake(lines) {
  for (const [id, qty] of lines) {
    const p = await Product.findOne({ id });
    if (tracked(p)) await Product.updateOne({ id }, { $set: { stock: Math.max(0, p.stock - qty) } });
  }
}

const linesOf = (order) => {
  const m = new Map();
  for (const i of order.items) m.set(i.productId, (m.get(i.productId) ?? 0) + i.qty);
  return [...m];
};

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

router.post('/orders', placeLimiter, requireCustomer, async (req, res) => {
  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order.', fields: z.flattenError(parsed.error).fieldErrors });
  }
  const { items, address, couponCode } = parsed.data;
  const email = req.auth.email;
  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ error: 'Please sign in again.' });

  // The pieces, from the database.
  const ids = [...new Set(items.map((i) => i.productId))];
  const products = new Map((await Product.find({ id: { $in: ids } })).map((p) => [p.id, p.toObject()]));
  const missing = ids.filter((id) => !products.has(id));
  if (missing.length) {
    return res.status(409).json({ error: 'A piece in your order is no longer available.', reason: 'missing', missing });
  }
  for (const i of items) {
    const p = products.get(i.productId);
    if (p.personalize && !i.personalization) return res.status(400).json({ error: `${p.name} needs your words and a font.` });
    if (p.personalize && i.personalization.text.length > (p.personalize.maxLength ?? 30)) {
      return res.status(400).json({ error: `The words for ${p.name} are too long.` });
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

  // The promo code, checked again here.
  let coupon = null;
  if (couponCode) {
    coupon = await Coupon.findOne({ code: couponCode.toUpperCase() });
    const problem = coupon ? coupon.problemFor(email, subtotal) : { reason: 'invalid' };
    if (problem) return res.status(422).json({ error: 'This promo code can’t be used.', ...problem });
  }
  const discount = computeDiscount(coupon, subtotal);

  // Stock last, so nothing is taken if anything above fails.
  const wanted = new Map();
  for (const l of lines) wanted.set(l.productId, (wanted.get(l.productId) ?? 0) + l.qty);
  const short = await takeStock(wanted, products);
  if (short.length) return res.status(409).json({ error: 'Not enough in stock.', reason: 'stock', short });

  let id = newId();
  while (await Order.exists({ id })) id = newId();
  let order;
  try {
    order = await Order.create({
      id,
      email,
      customerName: user.name,
      createdAt: Date.now(),
      status: 'placed',
      history: [],
      items: lines,
      subtotal,
      discount,
      coupon: coupon ? { code: coupon.code, type: coupon.type, value: coupon.value, minSubtotal: coupon.minSubtotal ?? 0 } : null,
      delivery: 0,
      total: round(subtotal - discount),
      payment: 'cash',
      address,
    });
  } catch (err) {
    await giveBack([...wanted]);
    throw err;
  }

  if (coupon && discount > 0) {
    await Coupon.updateOne({ _id: coupon._id }, { $push: { uses: { email, orderId: id, at: new Date(order.createdAt) } } });
  }
  user.address = address;
  await user.save();

  const result = order.toPublic();
  res.status(201).json({ order: result });
  emailOwner(order.toPublic({ withCustomer: true })); // after answering: the order is placed either way
});

router.get('/orders/mine', requireCustomer, async (req, res) => {
  const orders = await Order.find({ email: req.auth.email }).sort({ createdAt: -1 });
  res.json({ orders: orders.map((o) => o.toPublic()) });
});

router.post('/orders/:id/cancel', requireCustomer, async (req, res) => {
  const order = await Order.findOne({ id: req.params.id, email: req.auth.email });
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (isCancelled(order)) return res.json({ order: order.toPublic() });
  if (!['placed', 'confirmed'].includes(order.status)) {
    return res.status(409).json({ error: 'This order is already being prepared and can’t be cancelled.' });
  }
  order.setStatus('cancelled');
  await order.save();
  await giveBack(linesOf(order));
  res.json({ order: order.toPublic() });
});

router.get('/admin/orders', requireAdmin, async (req, res) => {
  const orders = await Order.find().sort({ createdAt: -1 });
  res.json({ orders: orders.map((o) => o.toPublic({ withCustomer: true })) });
});

router.patch('/admin/orders/:id', requireAdmin, async (req, res) => {
  const parsed = z.object({ status: z.enum(STATUSES) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Unknown status.' });
  const order = await Order.findOne({ id: req.params.id });
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  const { status } = parsed.data;
  const wasCancelled = isCancelled(order);
  if (status === 'cancelled' && !wasCancelled) await giveBack(linesOf(order));
  if (status !== 'cancelled' && wasCancelled) await retake(linesOf(order));
  order.setStatus(status);
  await order.save();
  res.json({ order: order.toPublic({ withCustomer: true }) });
});

export default router;
