export const RING_SIZES = Array.from({ length: 27 }, (_, i) => String(44 + i));

export const COMMON_RING_SIZES = RING_SIZES.filter((s) => Number(s) >= 48 && Number(s) <= 60);

export const hasSizes = (product) => Boolean(product?.sizes?.length);

export const usSize = (circumference) => Math.max(0, Math.round(((circumference - 36.5) / 2.55) * 2) / 2);

export const diameterOf = (circumference) => circumference / Math.PI;

export const SIZE_CHART = RING_SIZES.map((s) => {
  const c = Number(s);
  return { size: s, circumference: c, diameter: diameterOf(c).toFixed(1), us: usSize(c) };
});

export function sizeFromCircumference(mm) {
  const n = Number(String(mm).replace(',', '.'));
  if (!Number.isFinite(n) || n < 35 || n > 80) return null;
  return Math.round(n);
}

export function sizeFromDiameter(mm) {
  const n = Number(String(mm).replace(',', '.'));
  if (!Number.isFinite(n) || n < 11 || n > 26) return null;
  return Math.round(n * Math.PI);
}

export const sizeLabel = (size) => String(size).replace('.', ',');

export function parseSize(raw) {
  const text = String(raw).trim().replace(',', '.');
  if (!/^\d{1,2}(\.5)?$/.test(text)) return null;
  const n = Number(text);
  return n >= 1 && n <= 99 ? String(n) : null;
}
