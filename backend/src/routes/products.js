// Products (mounted at /api):
//   GET    /products                    the shop's pieces → { initialized, products }
//   POST   /admin/products              add a piece (its id is made from the name)
//   PUT    /admin/products/:id          change a piece
//   DELETE /admin/products/:id          delete a piece
//   POST   /admin/products/init         set up the list the first time (the original pieces)
//   POST   /admin/products/reset        delete the list: the website shows the original pieces again
// Until the list is set up (`initialized` false), the website shows its original pieces.
import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../auth/admin.js';
import { Product } from '../models/Product.js';
import { getSetting, setSetting } from '../models/Setting.js';

const router = Router();

const text = (max) => z.string().trim().max(max);
const mediaRef = z.string().trim().min(1).max(2000);

// What the admin can save. Unknown fields are dropped.
export const productSchema = z.object({
  id: z.string().trim().max(80).optional(),
  name: text(200).min(1),
  category: text(40).min(1),
  price: z.number().finite().positive().max(1_000_000),
  regularPrice: z.number().finite().positive().max(1_000_000).nullish(),
  stock: z.number().int().min(0).max(1_000_000).nullish(),
  material: text(200).optional(),
  metal: z.enum(['gold', 'silver']).optional(),
  tag: text(40).nullish(),
  image: mediaRef,
  gallery: z.array(mediaRef).max(10).nullish(),
  video: mediaRef.nullish(),
  description: text(5000).optional(),
  name_sq: text(200).nullish(),
  material_sq: text(200).nullish(),
  description_sq: text(5000).nullish(),
  personalize: z
    .object({
      style: z.enum(['nameplate', 'bar']),
      wear: z.enum(['necklace', 'bracelet']).optional(),
      maxLength: z.number().int().min(1).max(30),
      sample: text(30),
    })
    .nullish(),
});

// Empty optional fields are removed rather than saved as null.
const clean = (p) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null && v !== undefined && v !== ''));

export const slugify = (name) =>
  String(name)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'piece';

async function uniqueId(name) {
  const base = slugify(name);
  let id = base;
  for (let n = 2; await Product.exists({ id }); n += 1) id = `${base}-${n}`;
  return id;
}

export const productList = async () => (await Product.find().sort({ position: 1, _id: 1 })).map((p) => p.toPublic());

const invalid = (res, error) =>
  res.status(400).json({ error: 'Please check the product.', fields: z.flattenError(error).fieldErrors });

// Replaces the whole list (used to set it up, and by the import from a browser).
export async function replaceCatalog(products) {
  await Product.deleteMany({});
  if (products.length) {
    await Product.insertMany(products.map((p, i) => ({ ...clean(p), position: i })));
  }
  await setSetting('catalogInitialized', true);
}

router.get('/products', async (req, res) => {
  const initialized = await getSetting('catalogInitialized', false);
  res.json({ initialized, products: initialized ? await productList() : [] });
});

router.use('/admin/products', requireAdmin);

router.post('/admin/products/init', async (req, res) => {
  if (await getSetting('catalogInitialized', false)) return res.status(409).json({ error: 'The product list is already set up.' });
  const parsed = z.array(productSchema.required({ id: true })).max(2000).safeParse(req.body?.products);
  if (!parsed.success) return invalid(res, parsed.error);
  await replaceCatalog(parsed.data);
  res.status(201).json({ products: await productList() });
});

router.post('/admin/products/reset', async (req, res) => {
  await Product.deleteMany({});
  await setSetting('catalogInitialized', false);
  res.json({ ok: true });
});

router.post('/admin/products', async (req, res) => {
  if (!(await getSetting('catalogInitialized', false))) {
    return res.status(409).json({ error: 'Set up the product list first.', reason: 'not_initialized' });
  }
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const first = await Product.findOne().sort({ position: 1 });
  const product = await Product.create({
    ...clean(parsed.data),
    id: await uniqueId(parsed.data.name),
    position: (first?.position ?? 0) - 1, // new pieces come first
  });
  res.status(201).json({ product: product.toPublic(), products: await productList() });
});

router.put('/admin/products/:id', async (req, res) => {
  const product = await Product.findOne({ id: req.params.id });
  if (!product) return res.status(404).json({ error: 'This product no longer exists.' });
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const data = { ...parsed.data, id: product.id };
  // Replace the piece's fields: anything left out (e.g. a removed discount) is removed.
  const keep = { _id: product._id, id: product.id, position: product.position, createdAt: product.createdAt };
  await Product.replaceOne({ _id: product._id }, { ...clean(data), ...keep });
  const saved = await Product.findById(product._id);
  res.json({ product: saved.toPublic(), products: await productList() });
});

router.delete('/admin/products/:id', async (req, res) => {
  const { deletedCount } = await Product.deleteOne({ id: req.params.id });
  if (!deletedCount) return res.status(404).json({ error: 'This product no longer exists.' });
  res.json({ products: await productList() });
});

export default router;
