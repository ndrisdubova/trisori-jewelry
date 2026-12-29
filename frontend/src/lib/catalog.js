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

export function useProducts() {
  const raw = list(useStored(KEY, NONE));
  const { lang } = useI18n();
  return useMemo(() => (lang === 'en' ? raw : raw.map((p) => localize(p, lang))), [raw, lang]);
}

export function useProduct(id) {
  return useProducts().find((p) => p.id === id);
}

export function useRawProducts() {
  return list(useStored(KEY, NONE));
}

export function useRawProduct(id) {
  return useRawProducts().find((p) => p.id === id);
}

export const isCustomCatalog = () => read(KEY, NONE) !== null;

export const slugify = (name) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'piece';

export async function refreshCatalog() {
  if (!ONLINE) return;
  const { initialized, products } = await api('/products');
  write(KEY, initialized ? products : null);
}

export const startingProducts = () =>
  SEED_PRODUCTS.map((p) => ({
    ...p,
    name_sq: SEED_SQ[p.id]?.name,
    material_sq: SEED_SQ[p.id]?.material,
    description_sq: SEED_SQ[p.id]?.description,
  }));

async function ensureInitialized() {
  if (read(KEY, NONE) !== null) return;
  try {
    const { products } = await adminApi('/admin/products/init', { method: 'POST', body: { products: startingProducts() } });
    write(KEY, products);
  } catch (err) {
    if (err.status !== 409) throw err;
    await refreshCatalog();
  }
}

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

export const MAX_PER_ORDER = 10;
export const LOW_STOCK = 3;

export const isTracked = (product) => Number.isFinite(product?.stock);

export const maxQty = (product) =>
  isTracked(product) ? Math.max(0, Math.min(MAX_PER_ORDER, product.stock)) : MAX_PER_ORDER;

export const isSoldOut = (product) => isTracked(product) && product.stock <= 0;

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

export const takeStock = (lines) => moveStock(lines, -1, true);
export const returnStock = (lines) => moveStock(lines, 1, false);
export const retakeStock = (lines) => moveStock(lines, -1, false);

export const isOnSale = (product) => Number.isFinite(product?.regularPrice) && product.regularPrice > product.price;

export const percentOff = (product) =>
  isOnSale(product) ? Math.round((1 - product.price / product.regularPrice) * 100) : 0;

export const metalOf = (p) => p?.metal ?? (/argjend|silver/i.test(`${p?.material_sq ?? ''} ${p?.material ?? ''}`) ? 'silver' : 'gold');
