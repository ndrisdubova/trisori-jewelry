// GET /api/health: whether the API is up and connected to the database.
import { Router } from 'express';
import mongoose from 'mongoose';
import { dbState } from '../config/db.js';

const router = Router();

router.get('/', async (req, res) => {
  const state = dbState();
  let ok = state === 'connected';
  if (ok) {
    try {
      await mongoose.connection.db.admin().ping();
    } catch {
      ok = false;
    }
  }
  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'unavailable',
    database: ok ? 'connected' : state,
    uptime: Math.round(process.uptime()),
  });
});

export default router;
