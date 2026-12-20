import mongoose from 'mongoose';

mongoose.set('strictQuery', true);

const STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

export const dbState = () => STATES[mongoose.connection.readyState] ?? 'unknown';

const safeHost = () => {
  const { host, port, name } = mongoose.connection;
  return `${host}:${port}/${name}`;
};

export async function connectDB(uri) {
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
  mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected'));
  mongoose.connection.on('error', (err) => console.error('MongoDB error:', err.message));

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
  });
  console.log(`MongoDB connected: ${safeHost()}`);
  return mongoose.connection;
}

export const disconnectDB = () => mongoose.disconnect();
