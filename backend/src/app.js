// The Express app: middleware and routes. Started by server.js.
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import productsRouter from './routes/products.js';
import ordersRouter from './routes/orders.js';
import messagesRouter, { adminMessages } from './routes/messages.js';
import newsletterRouter from './routes/newsletter.js';
import settingsRouter from './routes/settings.js';
import mediaRouter from './routes/media.js';
import importRouter from './routes/import.js';
import couponsRouter from './routes/coupons.js';
import adminRouter from './routes/admin.js';
import { errorHandler, notFound } from './middleware/errors.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1); // behind one proxy (the host's), so req.ip is the visitor's address

// Photos and videos are shown on the website, which may be on another address than the API.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: env.clientOrigins,
    credentials: true,
  })
);

// Uploads and the one-time import read their own (larger) bodies, so they come before the 1 MB limit.
app.use('/api', mediaRouter);
app.use('/api', importRouter);

app.use(express.json({ limit: '1mb' }));

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api', productsRouter);
app.use('/api', ordersRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/admin/messages', adminMessages);
app.use('/api', newsletterRouter);
app.use('/api', settingsRouter);
app.use('/api/coupons', couponsRouter);
app.use('/api/admin', adminRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
