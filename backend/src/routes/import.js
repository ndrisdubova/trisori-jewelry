// POST /api/admin/import: copies what one browser saved (before the database existed) into the
// database: { products, orders, messages, subscribers, users }. Every part is optional.
// Products replace the product list; everything else is added, skipping what is already there.
// Photos uploaded in that browser are sent first (POST /api/admin/media) and refer to the server.
import { Router, json } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAdmin } from '../auth/admin.js';
import { Message } from '../models/Message.js';
import { Order, STATUSES } from '../models/Order.js';
import { Subscriber } from '../models/Subscriber.js';
import { User } from '../models/User.js';
import { productSchema, replaceCatalog } from './products.js';

const router = Router();
const text = (max) => z.string().trim().max(max);
const num = z.number().finite();
const email = z.email().max(254).transform((e) => e.toLowerCase());

const orderSchema = z.object({
  id: z.string().regex(/^TR\d{6}$/),
  createdAt: num,
  status: z.enum(STATUSES).catch('placed'),
  history: z.array(z.object({ key: z.string().max(20), at: num })).max(50).catch([]),
  cancelledAt: num.nullish(),
  items: z
    .array(
      z.object({
        productId: text(100),
        qty: z.number().int().min(1).max(100),
        name: text(200),
        price: num,
        image: text(2000).optional(),
        material: text(200).optional(),
        personalization: z.object({ text: text(30), font: text(30) }).nullish(),
      })
    )
    .min(1)
    .max(100),
  subtotal: num,
  discount: num.catch(0),
  coupon: z.object({ code: text(40), type: text(10).optional(), value: num.optional(), minSubtotal: num.optional() }).nullish(),
  total: num,
  address: z
    .object({ fullName: text(120), phone: text(40), street: text(200), city: text(100), notes: text(500).optional() })
    .partial(),
  customer: z.object({ email, name: text(120).optional() }),
});

const messageSchema = z.object({
  name: text(120),
  email: z.string().max(254),
  phone: text(40).optional(),
  reason: text(100).optional(),
  piece: text(200).optional(),
  message: text(5000),
  page: text(500).optional(),
  read: z.boolean().optional(),
  sentAt: z.union([z.string().max(40), num]).transform((v) => new Date(v).toISOString()),
});

const subscriberSchema = z.object({ email, subscribedAt: num.optional(), source: text(40).optional() });

const userSchema = z.object({
  email,
  name: text(120).min(1),
  salt: z.string().max(100),
  hash: z.string().regex(/^[0-9a-f]{64}$/),
  createdAt: num.optional(),
  photo: z.string().max(400_000).regex(/^data:image\//).nullish(),
});

const importSchema = z.object({
  products: z.array(productSchema.required({ id: true })).max(2000).optional(),
  orders: z.array(z.unknown()).max(10000).optional(),
  messages: z.array(z.unknown()).max(10000).optional(),
  subscribers: z.array(z.unknown()).max(100000).optional(),
  users: z.array(z.unknown()).max(100000).optional(),
});

// Items that don't fit are skipped (and counted), so one odd old record can't stop the rest.
const valid = (schema, list = []) => {
  const ok = [];
  let skipped = 0;
  for (const item of list) {
    const r = schema.safeParse(item);
    if (r.success) ok.push(r.data);
    else skipped += 1;
  }
  return { ok, skipped };
};

router.post('/admin/import', requireAdmin, json({ limit: '30mb' }), async (req, res) => {
  const parsed = importSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'The data to copy is not valid.', fields: z.flattenError(parsed.error).fieldErrors });
  const data = parsed.data;
  const result = {};

  if (data.products) {
    await replaceCatalog(data.products);
    result.products = data.products.length;
  }

  const users = valid(userSchema, data.users);
  let added = 0;
  for (const u of users.ok) {
    if (u.email === env.adminEmail || (await User.exists({ email: u.email }))) continue;
    await User.create({
      email: u.email,
      name: u.name,
      legacy: { salt: u.salt, hash: u.hash },
      createdAt: u.createdAt ?? Date.now(),
      photo: u.photo ?? null,
    });
    added += 1;
  }
  result.users = { added, skipped: users.skipped };

  const orders = valid(orderSchema, data.orders);
  added = 0;
  for (const o of orders.ok) {
    if (await Order.exists({ id: o.id })) continue;
    const { customer, ...rest } = o;
    await Order.create({ ...rest, email: customer.email, customerName: customer.name ?? '', delivery: 0, payment: 'cash' });
    added += 1;
  }
  result.orders = { added, skipped: orders.skipped };

  const messages = valid(messageSchema, data.messages);
  added = 0;
  for (const m of messages.ok) {
    if (await Message.exists({ email: m.email, sentAt: m.sentAt })) continue;
    await Message.create(m);
    added += 1;
  }
  result.messages = { added, skipped: messages.skipped };

  const subscribers = valid(subscriberSchema, data.subscribers);
  added = 0;
  for (const s of subscribers.ok) {
    const { upsertedCount } = await Subscriber.updateOne(
      { email: s.email },
      { $setOnInsert: { email: s.email, subscribedAt: s.subscribedAt ?? Date.now(), source: s.source ?? 'footer' } },
      { upsert: true }
    );
    added += upsertedCount;
  }
  result.subscribers = { added, skipped: subscribers.skipped };

  console.log('Imported from a browser:', JSON.stringify(result));
  res.json(result);
});

export default router;
