// A message from the website's contact form.
import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  name: String,
  email: String,
  phone: { type: String, default: '' },
  reason: String,
  piece: { type: String, default: '' },
  message: String,
  page: { type: String, default: '' },
  read: { type: Boolean, default: false },
  sentAt: { type: String, required: true }, // ISO date, as the website has always sent it
});

messageSchema.methods.toPublic = function toPublic() {
  // eslint-disable-next-line no-unused-vars
  const { _id, __v, ...rest } = this.toObject();
  return { id: String(_id), ...rest };
};

export const Message = mongoose.models.Message ?? mongoose.model('Message', messageSchema);
