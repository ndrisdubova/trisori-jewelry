// POST /api/coupons/check: the website checks a promo code at checkout.
// Answers with the coupon's discount, or 422 and a `reason` the website shows in the visitor's language:
// invalid, other_account, expired, used, min_subtotal (with minSubtotal).
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { Coupon } from '../models/Coupon.js';

const checkSchema = z.object({
  code: z.string().trim().min(1).max(40),
  email: z.email().max(254),
  subtotal: z.number().finite().min(0).max(1_000_000),
});

// Enough for a customer trying a few codes; too few to guess codes by trying many.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many tries. Please wait a few minutes and try again.', reason: 'too_many' },
});

const router = Router();

router.post('/check', limiter, async (req, res) => {
  const parsed = checkSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request.', reason: 'invalid' });
  const { code, email, subtotal } = parsed.data;

  const coupon = await Coupon.findOne({ code: code.toUpperCase() });
  if (!coupon) return res.status(422).json({ error: 'This promo code isn’t valid.', reason: 'invalid' });
  const problem = coupon.problemFor(email, subtotal);
  if (problem) return res.status(422).json({ error: 'This promo code can’t be used.', ...problem });
  res.json({ coupon: coupon.toPublic() });
});

export default router;
