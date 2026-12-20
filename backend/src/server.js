// Starts the API: connects to MongoDB, then listens for requests.
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { verifyMailer } from './mail/mailer.js';
import app from './app.js';

async function start() {
  try {
    await connectDB(env.mongoUri);
  } catch (err) {
    console.error(`Could not connect to MongoDB: ${err.message}`);
    console.error('Is MongoDB running? Locally: brew services start mongodb-community');
    process.exit(1);
  }

  await verifyMailer();

  const server = app.listen(env.port, () => {
    console.log(`Trisori API on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  // Finish open requests and close the database before stopping (Ctrl+C, or the host restarting).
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
