// Store settings (mounted at /api):
//   GET   /settings            what the website needs: { maintenance }
//   PATCH /admin/settings      { maintenance }
//   GET   /admin/customers     customer accounts (for the dashboard and coupon suggestions)
import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../auth/admin.js';
import { getSetting, setSetting } from '../models/Setting.js';
import { User } from '../models/User.js';

const router = Router();

const publicSettings = async () => ({ maintenance: Boolean(await getSetting('maintenance', false)) });

router.get('/settings', async (req, res) => res.json(await publicSettings()));

router.patch('/admin/settings', requireAdmin, async (req, res) => {
  const parsed = z.object({ maintenance: z.boolean() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid settings.' });
  await setSetting('maintenance', parsed.data.maintenance);
  res.json(await publicSettings());
});

router.get('/admin/customers', requireAdmin, async (req, res) => {
  const users = await User.find({ role: 'customer' }).sort({ createdAt: -1 });
  res.json({ customers: users.map((u) => u.toPublic()) });
});

export default router;
