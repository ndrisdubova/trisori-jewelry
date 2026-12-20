// A discount code. With `customers`, only those emails can use it (a personal discount);
// without, anyone can. `uses` and `sent` keep track of who used it and who was emailed it.
import mongoose from 'mongoose';

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ['percent', 'fixed'], required: true },
    value: { type: Number, required: true, min: 0 },
    minSubtotal: { type: Number, default: 0, min: 0 },
    expiresAt: { type: Date, default: null },
    active: { type: Boolean, default: true },
    customers: { type: [String], default: [] }, // lowercase emails; empty = everyone
    oncePerCustomer: { type: Boolean, default: true },
    note: { type: String, default: '', trim: true }, // the admin's own note, never shown to customers
    uses: {
      type: [{ email: String, orderId: String, at: Date, _id: false }],
      default: [],
    },
    sent: {
      type: [{ email: String, lang: String, at: Date, _id: false }],
      default: [],
    },
  },
  { timestamps: true }
);

// Why a code can't be used right now, or null if it can.
// The website turns the reason into a message in the visitor's language.
couponSchema.methods.problemFor = function problemFor(email, subtotal) {
  const who = String(email ?? '').trim().toLowerCase();
  if (!this.active) return { reason: 'invalid' };
  if (this.customers.length && !this.customers.includes(who)) return { reason: 'other_account' };
  if (this.expiresAt && this.expiresAt.getTime() < Date.now()) return { reason: 'expired' };
  if (this.oncePerCustomer && who && this.uses.some((u) => u.email === who)) return { reason: 'used' };
  if (this.minSubtotal && subtotal < this.minSubtotal) return { reason: 'min_subtotal', minSubtotal: this.minSubtotal };
  return null;
};

// What the website needs at checkout (never the customer list or the note).
couponSchema.methods.toPublic = function toPublic() {
  return {
    code: this.code,
    type: this.type,
    value: this.value,
    minSubtotal: this.minSubtotal || 0,
    expiresAt: this.expiresAt ? this.expiresAt.getTime() : null,
  };
};

export const Coupon = mongoose.models.Coupon ?? mongoose.model('Coupon', couponSchema);
