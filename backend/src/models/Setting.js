import mongoose from 'mongoose';

const settingSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: { type: mongoose.Schema.Types.Mixed },
});

export const Setting = mongoose.models.Setting ?? mongoose.model('Setting', settingSchema);

export async function getSetting(key, fallback) {
  const doc = await Setting.findOne({ key }).lean();
  return doc ? doc.value : fallback;
}

export const setSetting = (key, value) => Setting.updateOne({ key }, { $set: { value } }, { upsert: true });
