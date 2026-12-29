import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../auth/admin.js';
import { getSetting, setSetting } from '../models/Setting.js';
import { query } from '../config/db.js';
import { userFromRow, userPublic } from '../models/User.js';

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
  const rows = await query("SELECT * FROM users WHERE role = 'customer' ORDER BY created_at DESC");
  res.json({ customers: rows.map((r) => userPublic(userFromRow(r))) });
});

export default router;
