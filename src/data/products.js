// Trisori sells gold and silver jewelry only.
// These are the starting pieces. Once the admin edits the catalogue (Admin → Products), the
// edited list is used instead (see src/lib/catalog.js). Menus, collections and pages follow it.
import { currentLang } from '../i18n/core.js';

export const img = (id, w = 1000) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

export const IMAGES = {
  hero: img('1623321673989-830eff0fd59f', 2000), // gold chain with a heart pendant, held in a hand
  wrist: img('1596944924616-7b38e7cfac36', 1400), // fine gold chain bracelet
  ear: img('1600721391776-b5cd0e0048f9', 1400), // silver hoop earring
  featureDark: img('1721807550979-6e662d370e92', 1600), // gold curb chain on black
  aboutDark: img('1771734065116-61e16b353ded', 1600), // gold chain on black
  aboutSplit: img('1565206077209-0e7e57b6c152', 1400), // brushed silver bands
  cta: img('1585711715631-1e6bf224f092', 2000), // gold chain close-up
  collectionsCard: img('1708220040856-131e4f86a1aa', 900), // gold chains on a stand
};

export const CATEGORIES = [
  {
    id: 'rings',
    name: 'Rings',
    blurb: 'Bands, twists and sculpted rings.',
    image: img('1622398925373-3f91b1e275f5', 900),
  },
  {
    id: 'necklaces',
    name: 'Necklaces',
    blurb: 'Chains and pendants to layer or wear alone.',
    image: img('1783541507490-edb026e2a961', 900),
  },
  {
    id: 'earrings',
    name: 'Earrings',
    blurb: 'From everyday hoops to sculpted drops.',
    image: img('1727990865600-91f8cb8b0168', 900),
  },
  {
    id: 'bracelets',
    name: 'Bracelets',
    blurb: 'Links, charms and fine chains.',
    image: img('1602173574767-37ac01994b2a', 900),
  },
  {
    id: 'personalized',
    name: 'Personalized',
    blurb: 'Your name, number or words, in the font you choose.',
    image: img('1761211115639-54394f139142', 900), // gold heart necklace with engraved name rings
  },
];

// Personalized pieces carry `personalize`:
//   style      'nameplate' (the letters are cut from metal) or 'bar' (engraved on a plate)
//   wear       'necklace' or 'bracelet'
//   maxLength  the most characters the piece can hold
//   sample     shown in the preview until the customer types
// Their photos are drawings of the preview, made from the site itself (see README).
const personalizedImage = (id) => `/images/personalized/${id}.jpg`;

export const SEED_PRODUCTS = [
  // Rings
  {
    id: 'classic-gold-band',
    name: 'Classic Gold Band',
    category: 'rings',
    price: 690,
    material: '18k Yellow Gold',
    tag: 'Bestseller',
    image: img('1622398925373-3f91b1e275f5'),
    description:
      'A softly rounded band in solid 18k gold, polished to a warm glow. Made to be worn every day, for a lifetime.',
  },
  {
    id: 'twist-ring',
    name: 'Twist Ring',
    category: 'rings',
    price: 340,
    material: '18k Yellow Gold',
    image: img('1617038260897-41a1f14a8ca0'),
    description:
      'Two strands of polished gold twisted into one bold, sculptural band. Beautiful alone or stacked.',
  },
  {
    id: 'silver-duo-bands',
    name: 'Silver Duo Bands',
    category: 'rings',
    price: 160,
    material: 'Sterling Silver · Set of two',
    image: img('1550368566-f9cc32d7392d'),
    description:
      'A pair of slim sterling silver bands with a bright polish. Wear them together or share one with someone you love.',
  },
  {
    id: 'textured-silver-band',
    name: 'Textured Silver Band',
    category: 'rings',
    price: 120,
    material: 'Sterling Silver',
    image: img('1620968867360-5cda83d2bffd'),
    description:
      'A wide band with a hand-hammered, bark-like texture that catches the light differently with every turn.',
  },

  // Necklaces
  {
    id: 'oval-pendant-necklace',
    name: 'Oval Pendant Necklace',
    category: 'necklaces',
    price: 420,
    material: '18k Yellow Gold',
    tag: 'Bestseller',
    image: img('1783541507490-edb026e2a961'),
    description:
      'An open oval of polished gold on a smooth snake chain. Minimal, modern and endlessly wearable.',
  },
  {
    id: 'circle-pendant',
    name: 'Circle Pendant',
    category: 'necklaces',
    price: 260,
    material: '14k Yellow Gold',
    image: img('1773929345739-94db8a4ccd0c'),
    description:
      'A fine open circle suspended between two delicate chains: a quiet symbol of things that last.',
  },
  {
    id: 'gold-bar-pendant',
    name: 'Gold Bar Pendant',
    category: 'necklaces',
    price: 310,
    material: '18k Yellow Gold',
    image: img('1569397288884-4d43d6738fbd'),
    description:
      'A slender vertical bar on a fine chain. Ready to be engraved with a name, a date or a few words.',
  },
  {
    id: 'cuban-curb-chain',
    name: 'Cuban Curb Chain',
    category: 'necklaces',
    price: 890,
    material: '18k Yellow Gold',
    image: img('1721807550979-6e662d370e92'),
    description:
      'Flat, interlocking curb links with a mirror polish and a satisfying weight. A modern classic.',
  },
  {
    id: 'tree-of-life-pendant',
    name: 'Tree of Life Pendant',
    category: 'necklaces',
    price: 95,
    material: 'Sterling Silver',
    tag: 'New',
    image: img('1636103952204-0b738c225264'),
    description:
      'A finely pierced tree of life in sterling silver, on a delicate cable chain. A meaningful everyday piece.',
  },
  {
    id: 'silver-hearts-necklace',
    name: 'Silver Hearts Necklace',
    category: 'necklaces',
    price: 110,
    material: 'Sterling Silver',
    image: img('1676329947145-99145926d3eb'),
    description:
      'Five tiny puffed hearts scattered along a fine silver chain. Sweet, light and easy to layer.',
  },

  // Earrings
  {
    id: 'gold-teardrop-earrings',
    name: 'Gold Teardrop Earrings',
    category: 'earrings',
    price: 380,
    material: '18k Yellow Gold',
    tag: 'Bestseller',
    image: img('1727990865600-91f8cb8b0168'),
    description:
      'Sculpted, high-polish teardrops that look bold but feel weightless. Our most-loved earrings.',
  },
  {
    id: 'wave-hoops',
    name: 'Wave Hoops',
    category: 'earrings',
    price: 290,
    material: '14k Yellow Gold',
    tag: 'New',
    image: img('1723802205505-2f88b2227718'),
    description:
      'Fluted gold hoops that ripple like a wave as they move. Statement-making, yet easy to wear.',
  },
  {
    id: 'twisted-gold-hoops',
    name: 'Twisted Gold Hoops',
    category: 'earrings',
    price: 240,
    material: '14k Yellow Gold',
    image: img('1617038220319-276d3cfab638'),
    description:
      'Chunky rope-twist hoops in polished gold. The pair you will reach for every single morning.',
  },
  {
    id: 'trinity-hoops',
    name: 'Trinity Hoops',
    category: 'earrings',
    price: 280,
    material: 'Sterling Silver & 14k Gold',
    image: img('1615655114865-4cc1bda5901e'),
    description:
      'Three interlocking bands in silver, yellow gold and rose gold, rolled into one elegant hoop.',
  },
  {
    id: 'silver-hoops',
    name: 'Silver Hoops',
    category: 'earrings',
    price: 85,
    material: 'Sterling Silver',
    image: img('1600721391776-b5cd0e0048f9'),
    description: 'Lightweight, polished sterling silver hoops sized just right for every day.',
  },

  // Bracelets
  {
    id: 'bold-link-bracelet',
    name: 'Bold Link Bracelet',
    category: 'bracelets',
    price: 560,
    material: '18k Yellow Gold',
    image: img('1602173574767-37ac01994b2a'),
    description:
      'Chunky polished links with a satisfying weight. A modern statement that goes with everything.',
  },
  {
    id: 'gold-id-bracelet',
    name: 'Gold ID Bracelet',
    category: 'bracelets',
    price: 330,
    material: '14k Yellow Gold',
    tag: 'New',
    image: img('1777999802051-f6f0296e76af'),
    description:
      'A smooth gold plate on a fine chain, ready to be engraved with initials or a special date.',
  },
  {
    id: 'charm-chain-bracelet',
    name: 'Charm Chain Bracelet',
    category: 'bracelets',
    price: 270,
    material: '14k Yellow Gold',
    image: img('1778000000743-87e855360c51'),
    description:
      'A delicate chain dotted with tiny gold charms: stars, hearts and discs that shimmer as you move.',
  },
  {
    id: 'silver-link-bracelet',
    name: 'Silver Link Bracelet',
    category: 'bracelets',
    price: 140,
    material: 'Sterling Silver',
    image: img('1605884878538-6468614df578'),
    description:
      'Rounded sterling silver links with a bright finish. Clean, confident and made to be worn daily.',
  },
  {
    id: 'fine-chain-bracelet',
    name: 'Fine Chain Bracelet',
    category: 'bracelets',
    price: 150,
    material: '14k Yellow Gold',
    image: img('1596944924616-7b38e7cfac36'),
    description:
      'A barely-there chain that glows against the skin. Made for stacking, or wearing on its own.',
  },

  // Personalized
  {
    id: 'gold-name-necklace',
    name: 'Gold Name Necklace',
    category: 'personalized',
    price: 280,
    material: '14k Yellow Gold',
    metal: 'gold',
    tag: 'New',
    image: personalizedImage('gold-name-necklace'),
    personalize: { style: 'nameplate', wear: 'necklace', maxLength: 30, sample: 'Sofia' },
    description:
      'Your name, cut by hand from solid 14k gold and joined to a fine cable chain. Type the name and choose the font you love.',
  },
  {
    id: 'silver-name-necklace',
    name: 'Silver Name Necklace',
    category: 'personalized',
    price: 120,
    material: 'Sterling Silver',
    metal: 'silver',
    image: personalizedImage('silver-name-necklace'),
    personalize: { style: 'nameplate', wear: 'necklace', maxLength: 30, sample: 'Emma' },
    description:
      'A name in bright sterling silver on a delicate chain. A gift that is unmistakably theirs.',
  },
  {
    id: 'engraved-bar-necklace',
    name: 'Engraved Bar Necklace',
    category: 'personalized',
    price: 230,
    material: '14k Yellow Gold',
    metal: 'gold',
    image: personalizedImage('engraved-bar-necklace'),
    personalize: { style: 'bar', wear: 'necklace', maxLength: 30, sample: 'Always & Ever' },
    description:
      'A polished gold bar engraved with a name, a date or a few words that matter, on a fine chain.',
  },
  {
    id: 'gold-name-bracelet',
    name: 'Gold Name Bracelet',
    category: 'personalized',
    price: 240,
    material: '14k Yellow Gold',
    metal: 'gold',
    image: personalizedImage('gold-name-bracelet'),
    personalize: { style: 'nameplate', wear: 'bracelet', maxLength: 30, sample: 'Lina' },
    description:
      'A name in solid gold, set between two fine chains to sit beautifully on the wrist.',
  },
  {
    id: 'silver-name-bracelet',
    name: 'Silver Name Bracelet',
    category: 'personalized',
    price: 105,
    material: 'Sterling Silver',
    metal: 'silver',
    image: personalizedImage('silver-name-bracelet'),
    personalize: { style: 'nameplate', wear: 'bracelet', maxLength: 30, sample: 'Maya' },
    description:
      'A sterling silver name on a fine chain bracelet. Light, bright and made for every day.',
  },
  {
    id: 'engraved-bar-bracelet',
    name: 'Engraved Bar Bracelet',
    category: 'personalized',
    price: 110,
    material: 'Sterling Silver',
    metal: 'silver',
    image: personalizedImage('engraved-bar-bracelet'),
    personalize: { style: 'bar', wear: 'bracelet', maxLength: 30, sample: '12.06.2024' },
    description:
      'A smooth silver bar on a fine chain, engraved with initials, a name or a date to remember.',
  },
];

export const getCategory = (id) => CATEGORIES.find((c) => c.id === id);

// Euros, written the visitor's way: €1,250.50 in English, 1 250,50 € in Albanian.
// Albanian is written out by hand: browsers don't all know its rules and fall back to €1,250.
const englishEuros = {};
export function formatEuro(n = 0, decimals = 0) {
  if (currentLang() === 'sq') {
    const [whole, cents] = Math.abs(n).toFixed(decimals).split('.');
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
    return `${n < 0 ? '−' : ''}${grouped}${cents ? `,${cents}` : ''}\u00a0€`;
  }
  englishEuros[decimals] ??= new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return englishEuros[decimals].format(n);
}

export const formatPrice = (n) => formatEuro(n, 0);
