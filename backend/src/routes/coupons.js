import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { optionalCustomer } from '../auth/admin.js';
import { couponProblem, couponPublic, findCouponByCode } from '../models/Coupon.js';

const checkSchema = z.object({
  code: z.string().trim().min(1).max(40),
  subtotal: z.number().finite().min(0).max(1_000_000),
});

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many tries. Please wait a few minutes and try again.', reason: 'too_many' },
});

const router = Router();

const notValid = (res) => res.status(422).json({ error: 'This promo code isn’t valid.', reason: 'invalid' });

router.post('/check', limiter, optionalCustomer, async (req, res) => {
  const parsed = checkSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request.', reason: 'invalid' });
  const { code, subtotal } = parsed.data;

  const coupon = await findCouponByCode(code);
  if (!coupon) return notValid(res);
  const problem = couponProblem(coupon, req.auth?.email ?? '', subtotal, { guest: !req.auth });
  if (problem?.reason === 'invalid') return notValid(res);
  if (problem) return res.status(422).json({ error: 'This promo code can’t be used.', ...problem });
  res.json({ coupon: couponPublic(coupon) });
});

export default router;
