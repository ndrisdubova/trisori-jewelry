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
import couponsRouter from './routes/coupons.js';
import adminRouter from './routes/admin.js';
import { errorHandler, notFound } from './middleware/errors.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: env.clientOrigins,
    credentials: true,
  })
);

app.use((req, res, next) => {
  if (req.url !== '/api' && !req.url.startsWith('/api/')) req.url = `/api${req.url === '/' ? '' : req.url}`;
  next();
});

app.use('/api', mediaRouter);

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
