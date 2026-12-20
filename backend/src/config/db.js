// The MongoDB connection, through Mongoose.
import mongoose from 'mongoose';

// Only fields defined in a schema are used in queries; anything else is ignored.
mongoose.set('strictQuery', true);

const STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

export const dbState = () => STATES[mongoose.connection.readyState] ?? 'unknown';

// Where we are connected, without the username or password.
const safeHost = () => {
  const { host, port, name } = mongoose.connection;
  return `${host}:${port}/${name}`;
};

export async function connectDB(uri) {
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
  mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected'));
  mongoose.connection.on('error', (err) => console.error('MongoDB error:', err.message));

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000, // give up starting if MongoDB can't be reached in 10 s
  });
  console.log(`MongoDB connected: ${safeHost()}`);
  return mongoose.connection;
}

export const disconnectDB = () => mongoose.disconnect();
