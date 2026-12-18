// The product catalogue: the starting pieces until the admin changes anything, then the
// admin's list. Read with useProducts()/getProduct(); change through the admin functions below.
import { SEED_PRODUCTS } from '../data/products.js';
import { useMemo } from 'react';
import { read, useStored, write } from './db.js';
import { useI18n } from '../i18n/index.jsx';
import SEED_SQ from '../i18n/products.sq.js';

const KEY = 'trisori:catalog';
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

// Adds a new product (no id yet) or replaces the one with the same id.
export function saveProduct(product) {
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

export function deleteProduct(id) {
  write(
    KEY,
    getProducts().filter((p) => p.id !== id)
  );
}

export function restoreCatalog() {
  write(KEY, undefined);
}
