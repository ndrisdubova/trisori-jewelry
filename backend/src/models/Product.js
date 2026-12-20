import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    position: { type: Number, default: 0, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    regularPrice: { type: Number, min: 0 },
    stock: { type: Number, min: 0 },
  },
  { strict: false, timestamps: true, minimize: true }
);

productSchema.methods.toPublic = function toPublic() {
  const { _id, __v, position, createdAt, updatedAt, ...rest } = this.toObject();
  return rest;
};

export const Product = mongoose.models.Product ?? mongoose.model('Product', productSchema);
