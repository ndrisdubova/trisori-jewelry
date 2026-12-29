import { Router } from 'express';
import { pingDB } from '../config/db.js';

const router = Router();

router.get('/', async (req, res) => {
  const ok = await pingDB();
  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'unavailable',
    database: ok ? 'connected' : 'disconnected',
    uptime: Math.round(process.uptime()),
  });
});

export default router;
