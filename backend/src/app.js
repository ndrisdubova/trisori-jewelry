// The Express app: middleware and routes. Started by server.js.
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import healthRouter from './routes/health.js';
import ordersRouter from './routes/orders.js';
import messagesRouter from './routes/messages.js';
import couponsRouter from './routes/coupons.js';
import adminRouter from './routes/admin.js';
import { errorHandler, notFound } from './middleware/errors.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1); // behind one proxy (the host's), so req.ip is the visitor's address

app.use(helmet());
app.use(
  cors({
    origin: env.clientOrigins,
    credentials: true, // allows sign-in cookies later
  })
);
app.use(express.json({ limit: '1mb' }));

app.use('/api/health', healthRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/coupons', couponsRouter);
app.use('/api/admin', adminRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
