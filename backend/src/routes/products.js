import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../auth/admin.js';
import { one, query, transaction } from '../config/db.js';
import { PRODUCT_COLUMNS, cleanProduct as clean, findProduct, productExists, productList, productRow } from '../models/Product.js';
import { getSetting, setSetting } from '../models/Setting.js';

const router = Router();

const text = (max) => z.string().trim().max(max);
const mediaRef = z.string().trim().min(1).max(2000);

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
  sizes: z
    .array(z.string().trim().regex(/^\d{1,2}(\.5)?$/))
    .max(60)
    .nullish(),
  personalize: z
    .object({
      style: z.enum(['nameplate', 'bar']),
      wear: z.enum(['necklace', 'bracelet']).optional(),
      maxLength: z.number().int().min(1).max(30),
      sample: text(30),
    })
    .nullish(),
});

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
  for (let n = 2; await productExists(id); n += 1) id = `${base}-${n}`;
  return id;
}

const invalid = (res, error) =>
  res.status(400).json({ error: 'Please check the product.', fields: z.flattenError(error).fieldErrors });

export async function replaceCatalog(products) {
  const now = Date.now();
  await transaction(async (conn) => {
    await conn.query('DELETE FROM products');
    for (let i = 0; i < products.length; i += 100) {
      const rows = products.slice(i, i + 100).map((p, j) => productRow(p, { position: i + j, updatedAt: now }));
      await conn.query(`INSERT INTO products ${PRODUCT_COLUMNS} VALUES ?`, [rows]);
    }
    await setSetting('catalogInitialized', true, conn);
  });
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
  await transaction(async (conn) => {
    await conn.query('DELETE FROM products');
    await setSetting('catalogInitialized', false, conn);
  });
  res.json({ ok: true });
});

router.post('/admin/products', async (req, res) => {
  if (!(await getSetting('catalogInitialized', false))) {
    return res.status(409).json({ error: 'Set up the product list first.', reason: 'not_initialized' });
  }
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const first = await one('SELECT MIN(position) AS position FROM products');
  const id = await uniqueId(parsed.data.name);
  await query(`INSERT INTO products ${PRODUCT_COLUMNS} VALUES (?)`, [
    productRow({ ...clean(parsed.data), id }, { position: (first?.position ?? 0) - 1 }),
  ]);
  res.status(201).json({ product: await findProduct(id), products: await productList() });
});

router.put('/admin/products/:id', async (req, res) => {
  const existing = await one('SELECT id, position, created_at FROM products WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'This product no longer exists.' });
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return invalid(res, parsed.error);
  const [, position, name, category, price, regularPrice, stock, details, , updatedAt] = productRow(
    { ...parsed.data, id: existing.id },
    { position: existing.position, createdAt: existing.created_at }
  );
  await query(
    'UPDATE products SET position = ?, name = ?, category = ?, price = ?, regular_price = ?, stock = ?, details = ?, updated_at = ? WHERE id = ?',
    [position, name, category, price, regularPrice, stock, details, updatedAt, existing.id]
  );
  res.json({ product: await findProduct(existing.id), products: await productList() });
});

router.delete('/admin/products/:id', async (req, res) => {
  const { affectedRows } = await query('DELETE FROM products WHERE id = ?', [req.params.id]);
  if (!affectedRows) return res.status(404).json({ error: 'This product no longer exists.' });
  res.json({ products: await productList() });
});


export default router;
