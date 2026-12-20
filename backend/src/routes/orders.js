// POST /api/orders/notify: the website sends a just-placed order; the owner gets an email.
// Orders are still saved in the customer's browser; once they are saved here too, this
// becomes part of creating the order.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { sendMail } from '../mail/mailer.js';
import { newOrderEmail } from '../mail/templates/newOrder.js';
import { Coupon } from '../models/Coupon.js';

const text = (max) => z.string().trim().max(max);
const amount = z.number().finite().min(0).max(1_000_000);

const orderSchema = z.object({
  id: z.string().regex(/^TR\d{6}$/),
  createdAt: z.number().int().positive(),
  items: z
    .array(
      z.object({
        productId: text(100).min(1),
        name: text(200).min(1),
        material: text(200).optional(),
        price: amount,
        qty: z.number().int().min(1).max(10),
        personalization: z
          .object({ text: text(30).min(1), font: text(30).min(1) })
          .nullish(),
      })
    )
    .min(1)
    .max(50),
  subtotal: amount,
  discount: amount,
  total: amount,
  coupon: z.object({ code: text(40), description: text(200).optional() }).nullish(),
  address: z.object({
    fullName: text(120).min(1),
    phone: text(40).min(5),
    street: text(200).min(1),
    city: text(100).min(1),
    notes: text(500).optional().default(''),
  }),
  customer: z.object({
    name: text(120).min(1),
    email: z.email().max(254),
  }),
});

// The totals must add up, so the email never shows numbers that contradict each other.
const cents = (n) => Math.round(n * 100);
function totalsMatch(o) {
  const subtotal = o.items.reduce((sum, i) => sum + cents(i.price) * i.qty, 0);
  return (
    subtotal === cents(o.subtotal) &&
    cents(o.discount) <= subtotal &&
    cents(o.total) === subtotal - cents(o.discount)
  );
}

// A few orders per visitor is plenty; this stops anyone flooding the owner's inbox.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many orders from this address. Please try again later.' },
});

// Marks the order's code as used by this customer, so a once-per-customer code can't be used again.
// The order is already placed, so a problem here is only logged.
async function recordCouponUse(order) {
  if (!order.coupon?.code || !(order.discount > 0)) return;
  try {
    const email = order.customer.email.toLowerCase();
    const { matchedCount } = await Coupon.updateOne(
      { code: order.coupon.code.toUpperCase(), 'uses.orderId': { $ne: order.id } },
      { $push: { uses: { email, orderId: order.id, at: new Date(order.createdAt) } } }
    );
    if (!matchedCount) console.warn(`Order ${order.id}: coupon ${order.coupon.code} not found (or already recorded).`);
  } catch (err) {
    console.error(`Order ${order.id}: could not record coupon ${order.coupon.code}: ${err.message}`);
  }
}

const router = Router();

router.post('/notify', limiter, async (req, res) => {
  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order.', fields: z.flattenError(parsed.error).fieldErrors });
  }
  const order = parsed.data;
  if (!totalsMatch(order)) {
    return res.status(400).json({ error: 'The order totals do not add up.' });
  }
  if (!env.ownerEmail && env.smtp.host) {
    console.error('OWNER_EMAIL is not set: the new order email has nowhere to go.');
    return res.status(503).json({ error: 'Order emails are not set up yet.' });
  }

  await recordCouponUse(order);

  const { subject, html, text: plain } = newOrderEmail(order);
  await sendMail({
    to: env.ownerEmail || 'owner@example.com',
    subject,
    html,
    text: plain,
    replyTo: `${order.customer.name.replace(/["<>]/g, '')} <${order.customer.email}>`,
  });
  console.log(`New order email sent for ${order.id}`);
  res.status(202).json({ ok: true });
});

export default router;
