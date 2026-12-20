// Newsletter (mounted at /api):
//   POST   /newsletter                  { email, source } → { result: 'subscribed' | 'already' }
//   GET    /admin/newsletter            every sign-up
//   DELETE /admin/newsletter/:email     remove one
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { requireAdmin } from '../auth/admin.js';
import { Subscriber } from '../models/Subscriber.js';

const router = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-ups from this address. Please try again later.' },
});

router.post('/newsletter', limiter, async (req, res) => {
  const parsed = z
    .object({ email: z.email().max(254).transform((e) => e.toLowerCase()), source: z.string().trim().max(40).default('footer') })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please enter a valid email address.' });
  const { email, source } = parsed.data;
  const { upsertedCount } = await Subscriber.updateOne(
    { email },
    { $setOnInsert: { email, source, subscribedAt: Date.now() } },
    { upsert: true }
  );
  res.status(upsertedCount ? 201 : 200).json({ result: upsertedCount ? 'subscribed' : 'already' });
});

const list = async () => (await Subscriber.find().sort({ subscribedAt: -1 })).map((s) => s.toPublic());

router.get('/admin/newsletter', requireAdmin, async (req, res) => res.json({ subscribers: await list() }));

router.delete('/admin/newsletter/:email', requireAdmin, async (req, res) => {
  await Subscriber.deleteOne({ email: String(req.params.email).toLowerCase() });
  res.json({ subscribers: await list() });
});

export default router;
