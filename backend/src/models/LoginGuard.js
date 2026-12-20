// Wrong passwords per account: after MAX_FAILS in a row, the account can't sign in for LOCK_MINUTES,
// from any device. A correct password clears the count. Records remove themselves a day later.
import mongoose from 'mongoose';

export const MAX_FAILS = 4;
export const LOCK_MINUTES = 5;

const guardSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true },
  fails: { type: Number, default: 0 },
  lockedUntil: { type: Date, default: null },
  updatedAt: { type: Date, default: () => new Date(), expires: 60 * 60 * 24 },
});

const LoginGuard = mongoose.models.LoginGuard ?? mongoose.model('LoginGuard', guardSchema);

// Minutes until the account can try again, or 0 if it isn't locked.
export async function lockedFor(email) {
  const g = await LoginGuard.findOne({ email }).lean();
  const ms = g?.lockedUntil ? g.lockedUntil.getTime() - Date.now() : 0;
  return ms > 0 ? Math.ceil(ms / 60_000) : 0;
}

// Counts a wrong password. Returns the minutes locked if this one locked the account, else 0.
export async function recordFail(email) {
  const g = await LoginGuard.findOneAndUpdate(
    { email },
    { $inc: { fails: 1 }, $set: { updatedAt: new Date() } },
    { upsert: true, new: true }
  );
  if (g.fails < MAX_FAILS) return 0;
  await LoginGuard.updateOne({ email }, { $set: { fails: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } });
  return LOCK_MINUTES;
}

export const clearFails = (email) => LoginGuard.deleteOne({ email });
