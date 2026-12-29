import { fromJson, one, query } from '../config/db.js';

const OWN_COLUMNS = new Set(['id', 'name', 'category', 'price', 'regularPrice', 'stock', 'position', 'createdAt', 'updatedAt']);

const present = (v) => v !== null && v !== undefined && v !== '';

export const cleanProduct = (p) => Object.fromEntries(Object.entries(p).filter(([, v]) => present(v)));

export function productFromRow(r) {
  return cleanProduct({
    ...fromJson(r.details, {}),
    id: r.id,
    name: r.name,
    category: r.category,
    price: r.price,
    regularPrice: r.regular_price,
    stock: r.stock,
  });
}

export function productRow(p, { position, createdAt, updatedAt = Date.now() }) {
  const details = Object.fromEntries(Object.entries(cleanProduct(p)).filter(([k]) => !OWN_COLUMNS.has(k)));
  return [
    p.id,
    position,
    p.name,
    p.category,
    p.price,
    present(p.regularPrice) ? p.regularPrice : null,
    present(p.stock) ? p.stock : null,
    JSON.stringify(details),
    createdAt ?? updatedAt,
    updatedAt,
  ];
}

export const PRODUCT_COLUMNS =
  '(id, position, name, category, price, regular_price, stock, details, created_at, updated_at)';

export const productList = async () =>
  (await query('SELECT * FROM products ORDER BY position ASC, created_at ASC, id ASC')).map(productFromRow);

export async function findProduct(id) {
  const row = await one('SELECT * FROM products WHERE id = ?', [id]);
  return row ? productFromRow(row) : null;
}

export const productExists = async (id) => Boolean(await one('SELECT 1 AS x FROM products WHERE id = ?', [id]));

