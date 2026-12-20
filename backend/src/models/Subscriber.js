// A newsletter sign-up.
import mongoose from 'mongoose';

const subscriberSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  subscribedAt: { type: Number, default: () => Date.now() },
  source: { type: String, default: 'footer' },
});

subscriberSchema.methods.toPublic = function toPublic() {
  return { email: this.email, subscribedAt: this.subscribedAt, source: this.source };
};

export const Subscriber = mongoose.models.Subscriber ?? mongoose.model('Subscriber', subscriberSchema);
