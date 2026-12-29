import '@fontsource/great-vibes/400.css';
import '@fontsource/pacifico/400.css';
import '@fontsource/dancing-script/700.css';
import '@fontsource/playfair-display/600.css';
import '@fontsource/cinzel/600.css';
import '@fontsource/montserrat/600.css';

export const FONTS = [
  { id: 'script', label: 'Script', family: 'Great Vibes', weight: 400, scale: 1.12 },
  { id: 'bold-script', label: 'Bold Script', family: 'Pacifico', weight: 400, scale: 0.86 },
  { id: 'handwritten', label: 'Handwritten', family: 'Dancing Script', weight: 700, scale: 1 },
  { id: 'classic', label: 'Classic', family: 'Playfair Display', weight: 600, scale: 0.92 },
  { id: 'roman', label: 'Roman', family: 'Cinzel', weight: 600, scale: 0.86 },
  { id: 'modern', label: 'Modern', family: 'Montserrat', weight: 600, scale: 0.86 },
];

export const DEFAULT_FONT = FONTS[0].id;

export const getFont = (id) => FONTS.find((f) => f.id === id) ?? null;

export const fontStyle = (id) => {
  const f = getFont(id);
  return f ? { fontFamily: `'${f.family}', cursive`, fontWeight: f.weight } : undefined;
};

const NOT_ALLOWED = {
  nameplate: /[^\p{L}\p{N}\s&'’.-]/gu,
  bar: /[^\p{L}\p{N}\s&'’.,/♥-]/gu,
};

export const ALLOWED_HINT = {
  nameplate: 'Letters, numbers, spaces and & \' - .',
  bar: 'Letters, numbers, spaces and & \' - . , / ♥',
};

export function cleanInput(product, raw) {
  const p = product.personalize;
  return raw.replace(NOT_ALLOWED[p.style], '').replace(/\s{2,}/g, ' ').slice(0, p.maxLength);
}

export function validPersonalization(product, text, fontId) {
  if (!product?.personalize) return null;
  const clean = cleanInput(product, text ?? '').trim();
  if (!clean || !getFont(fontId)) return null;
  return { text: clean, font: fontId };
}

export const lineKey = (productId, personalization, size) => {
  const base = personalization ? `${productId}|${personalization.font}|${personalization.text}` : productId;
  return size ? `${base}#${size}` : base;
};

export const itemKey = (item) => item.key ?? lineKey(item.productId, item.personalization, item.size);
