import mongoose from 'mongoose';

const opts = { _id: false };
const personalizationSchema = new mongoose.Schema({ text: String, font: String }, opts);
const couponSchema = new mongoose.Schema(
  { code: String, type: { type: String }, value: Number, minSubtotal: Number },
  opts
);
const addressSchema = new mongoose.Schema(
  { fullName: String, phone: String, street: String, city: String, notes: String },
  opts
);

const lineSchema = new mongoose.Schema(
  {
    productId: String,
    qty: Number,
    name: String,
    price: Number,
    image: String,
    material: String,
    personalization: { type: personalizationSchema, default: undefined },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    email: { type: String, required: true, lowercase: true, index: true },
    customerName: { type: String, default: '' },
    createdAt: { type: Number, required: true },
    status: { type: String, default: 'placed' },
    history: { type: [{ key: String, at: Number, _id: false }], default: [] },
    cancelledAt: { type: Number, default: null },
    items: { type: [lineSchema], default: [] },
    subtotal: Number,
    discount: { type: Number, default: 0 },
    coupon: { type: couponSchema, default: null },
    delivery: { type: Number, default: 0 },
    total: Number,
    payment: { type: String, default: 'cash' },
    address: { type: addressSchema, default: null },
  },
  { minimize: false }
);

export const STATUSES = ['placed', 'confirmed', 'preparing', 'shipping', 'delivered', 'cancelled'];
export const isCancelled = (o) => o.status === 'cancelled' || Boolean(o.cancelledAt);

orderSchema.methods.setStatus = function setStatus(key, at = Date.now()) {
  this.status = key;
  this.history.push({ key, at });
  this.cancelledAt = key === 'cancelled' ? (this.cancelledAt ?? at) : null;
};

orderSchema.methods.toPublic = function toPublic({ withCustomer = false } = {}) {
  const { _id, __v, email, customerName, ...rest } = this.toObject();
  return withCustomer ? { ...rest, customer: { email, name: customerName || email } } : rest;
};

export const Order = mongoose.models.Order ?? mongoose.model('Order', orderSchema);
