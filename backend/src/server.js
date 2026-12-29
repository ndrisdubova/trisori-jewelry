import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { verifyMailer } from './mail/mailer.js';
import { startSending } from './mail/newsletterSender.js';
import { fillUnsubscribeTokens } from './models/Subscriber.js';
import app from './app.js';

async function start() {
  try {
    await connectDB(env.db);
  } catch (err) {
    console.error(`Could not connect to MySQL: ${err.message}`);
    console.error('Is MySQL running, and are DB_HOST, DB_NAME, DB_USER and DB_PASSWORD right in backend/.env?');
    console.error('On this Mac: start MAMP (its MySQL is what backend/.env points at).');
    process.exit(1);
  }

  await fillUnsubscribeTokens();
  await verifyMailer();

  const server = app.listen(env.port, () => {
    console.log(`Trisori API on http://localhost:${env.port} (${env.nodeEnv})`);
    startSending();
  });

  const shutdown = (signal) => {
    console.log(`${signal}: shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
