// A piece in the shop. `id` is the readable id used in links (/piece/<id>). `position` keeps the
// admin's order (new pieces first). Other fields are as the website uses them (see src/data/products.js
// in the website): name, category, price, regularPrice, stock, material, metal, tag, image, gallery,
// video, description, the Albanian fields (name_sq…) and personalize.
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

// As the website wants it: no Mongo fields.
productSchema.methods.toPublic = function toPublic() {
  // eslint-disable-next-line no-unused-vars
  const { _id, __v, position, createdAt, updatedAt, ...rest } = this.toObject();
  return rest;
};

export const Product = mongoose.models.Product ?? mongoose.model('Product', productSchema);
