// The product catalogue: the starting pieces until the admin changes anything, then the
// admin's list. Read with useProducts()/getProduct(); change through the admin functions below.
// With the server, the list is in the database: refreshCatalog() fetches it, and changes are sent
// there. Until the list is set up in the database, the starting pieces are shown.
import { SEED_PRODUCTS } from '../data/products.js';
import { useMemo } from 'react';
import { ONLINE, dataKey, read, useStored, write } from './db.js';
import { api } from './api.js';
import { adminApi } from '../admin/server.js';
import { useI18n } from '../i18n/index.jsx';
import SEED_SQ from '../i18n/products.sq.js';

const KEY = dataKey('catalog');
const NONE = null;

const list = (stored) => stored ?? SEED_PRODUCTS;

export const getProducts = () => list(read(KEY, NONE));
export const getProduct = (id) => getProducts().find((p) => p.id === id);

// A product's name, material and description in the visitor's language. Albanian comes from the
// product's own fields (name_sq, material_sq, description_sq, set in the admin), or for the
// starting pieces from i18n/products.sq.js; anything missing stays in English.
export function localize(product, lang) {
  if (!product || lang === 'en') return product;
  const seed = SEED_SQ[product.id] ?? {};
  return {
    ...product,
    name: product.name_sq || seed.name || product.name,
    material: product.material_sq || seed.material || product.material,
    description: product.description_sq || seed.description || product.description,
  };
}

// For the website: products in the visitor's language.
export function useProducts() {
  const raw = list(useStored(KEY, NONE));
  const { lang } = useI18n();
  return useMemo(() => (lang === 'en' ? raw : raw.map((p) => localize(p, lang))), [raw, lang]);
}

export function useProduct(id) {
  return useProducts().find((p) => p.id === id);
}

// For the admin: products exactly as saved (English plus the Albanian fields).
export function useRawProducts() {
  return list(useStored(KEY, NONE));
}

export function useRawProduct(id) {
  return useRawProducts().find((p) => p.id === id);
}

export const isCustomCatalog = () => read(KEY, NONE) !== null;

/* ---------- Admin ---------- */

export const slugify = (name) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'piece';

/* With the server */

export async function refreshCatalog() {
  if (!ONLINE) return;
  const { initialized, products } = await api('/products');
  write(KEY, initialized ? products : null);
}

// The starting pieces with their Albanian text, as the database keeps them.
export const startingProducts = () =>
  SEED_PRODUCTS.map((p) => ({
    ...p,
    name_sq: SEED_SQ[p.id]?.name,
    material_sq: SEED_SQ[p.id]?.material,
    description_sq: SEED_SQ[p.id]?.description,
  }));

// Before the first change, the database gets the starting pieces, so the change applies to them.
async function ensureInitialized() {
  if (read(KEY, NONE) !== null) return;
  try {
    const { products } = await adminApi('/admin/products/init', { method: 'POST', body: { products: startingProducts() } });
    write(KEY, products);
  } catch (err) {
    if (err.status !== 409) throw err; // 409: already set up (e.g. from another device)
    await refreshCatalog();
  }
}

// Adds a new product (no id yet) or replaces the one with the same id.
export async function saveProduct(product) {
  if (ONLINE) {
    await ensureInitialized();
    const exists = product.id && getProducts().some((p) => p.id === product.id);
    const { product: saved, products } = exists
      ? await adminApi(`/admin/products/${encodeURIComponent(product.id)}`, { method: 'PUT', body: product })
      : await adminApi('/admin/products', { method: 'POST', body: { ...product, id: undefined } });
    write(KEY, products);
    return saved;
  }
  const products = getProducts();
  if (product.id && products.some((p) => p.id === product.id)) {
    write(KEY, products.map((p) => (p.id === product.id ? product : p)));
    return product;
  }
  const base = slugify(product.name);
  let id = base;
  for (let n = 2; products.some((p) => p.id === id); n += 1) id = `${base}-${n}`;
  const created = { ...product, id };
  write(KEY, [created, ...products]);
  return created;
}

export async function deleteProduct(id) {
  if (ONLINE) {
    await ensureInitialized();
    const { products } = await adminApi(`/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
    write(KEY, products);
    return;
  }
  write(
    KEY,
    getProducts().filter((p) => p.id !== id)
  );
}

export async function restoreCatalog() {
  if (ONLINE) {
    await adminApi('/admin/products/reset', { method: 'POST' });
    write(KEY, null);
    return;
  }
  write(KEY, undefined);
}

/* ---------- Stock ---------- */
// (Without the server. With it, the server takes and returns stock with each order.)
// A product's `stock` is how many pieces are left. Without it (empty in the admin) the piece is
// not counted and can always be ordered. One order line holds at most MAX_PER_ORDER pieces.

export const MAX_PER_ORDER = 10;
export const LOW_STOCK = 3; // "Only 2 left" is shown at this many or fewer

export const isTracked = (product) => Number.isFinite(product?.stock);

// The most of this piece one customer can have right now.
export const maxQty = (product) =>
  isTracked(product) ? Math.max(0, Math.min(MAX_PER_ORDER, product.stock)) : MAX_PER_ORDER;

export const isSoldOut = (product) => isTracked(product) && product.stock <= 0;

// Changes stock by `sign` × each line's qty (-1 when ordered, +1 when an order is cancelled).
// With `strict`, nothing changes and an error lists the pieces there aren't enough of.
function moveStock(lines, sign, strict) {
  const wanted = new Map();
  for (const { productId, qty } of lines) wanted.set(productId, (wanted.get(productId) ?? 0) + qty);
  const products = getProducts();
  if (!products.some((p) => isTracked(p) && wanted.has(p.id))) return;
  if (strict) {
    const short = products.filter((p) => isTracked(p) && wanted.has(p.id) && p.stock < wanted.get(p.id));
    if (short.length) {
      const err = new Error('Not enough in stock');
      err.short = short.map((p) => ({ id: p.id, name: p.name, stock: Math.max(0, p.stock) }));
      throw err;
    }
  }
  write(
    KEY,
    products.map((p) =>
      isTracked(p) && wanted.has(p.id) ? { ...p, stock: Math.max(0, p.stock + sign * wanted.get(p.id)) } : p
    )
  );
}

// Takes ordered pieces out of stock, or throws (changing nothing) if there aren't enough.
export const takeStock = (lines) => moveStock(lines, -1, true);
// Puts a cancelled order's pieces back.
export const returnStock = (lines) => moveStock(lines, 1, false);
// Takes them out again when a cancelled order is reopened, even if that empties the stock.
export const retakeStock = (lines) => moveStock(lines, -1, false);

/* ---------- Discounts ---------- */
// A discounted piece keeps its usual price in `regularPrice`; `price` is always what the customer
// pays, so the bag, checkout and orders need nothing special.

export const isOnSale = (product) => Number.isFinite(product?.regularPrice) && product.regularPrice > product.price;

// Whole percent off, e.g. 15 for €420 → €357.
export const percentOff = (product) =>
  isOnSale(product) ? Math.round((1 - product.price / product.regularPrice) * 100) : 0;
