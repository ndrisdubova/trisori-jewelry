// Personalized pieces: the fonts customers can choose and the rules for what can be engraved.
// To offer another font: install it from Fontsource (npm install @fontsource/<name>),
// import its weight below and add it to FONTS.
import '@fontsource/great-vibes/400.css';
import '@fontsource/pacifico/400.css';
import '@fontsource/dancing-script/700.css';
import '@fontsource/playfair-display/600.css';
import '@fontsource/cinzel/600.css';
import '@fontsource/montserrat/600.css';

// `scale` evens out how large each font looks at the same size.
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

// Name pieces are cut from metal, so they take letters, numbers and a few joining marks.
// Engraved bars also take dates and a heart.
const NOT_ALLOWED = {
  nameplate: /[^\p{L}\p{N}\s&'’.-]/gu,
  bar: /[^\p{L}\p{N}\s&'’.,/♥-]/gu,
};

export const ALLOWED_HINT = {
  nameplate: 'Letters, numbers, spaces and & \' - .',
  bar: 'Letters, numbers, spaces and & \' - . , / ♥',
};

// What the customer typed, without characters the workshop can't make, trimmed to the piece's limit.
export function cleanInput(product, raw) {
  const p = product.personalize;
  return raw.replace(NOT_ALLOWED[p.style], '').replace(/\s{2,}/g, ' ').slice(0, p.maxLength);
}

// A personalization ready to save, or null if it isn't valid for this piece.
export function validPersonalization(product, text, fontId) {
  if (!product?.personalize) return null;
  const clean = cleanInput(product, text ?? '').trim();
  if (!clean || !getFont(fontId)) return null;
  return { text: clean, font: fontId };
}

// Bag lines are told apart by piece, and for personalized pieces by text and font too,
// so "Sofia" and "Emma" necklaces are two separate lines.
export const lineKey = (productId, personalization) =>
  personalization ? `${productId}|${personalization.font}|${personalization.text}` : productId;

export const itemKey = (item) => item.key ?? lineKey(item.productId, item.personalization);
