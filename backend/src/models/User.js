import mongoose from 'mongoose';

const opts = { _id: false };
const legacySchema = new mongoose.Schema({ salt: String, hash: String }, opts);
const addressSchema = new mongoose.Schema(
  { fullName: String, phone: String, street: String, city: String, notes: String },
  opts
);

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
  passwordHash: { type: String, default: null },
  legacy: { type: legacySchema, default: undefined },
  photo: { type: String, default: null },
  address: { type: addressSchema, default: null },
  createdAt: { type: Number, default: () => Date.now() },
});

userSchema.methods.toPublic = function toPublic() {
  return { name: this.name, email: this.email, createdAt: this.createdAt, photo: this.photo ?? null };
};

export const User = mongoose.models.User ?? mongoose.model('User', userSchema);
