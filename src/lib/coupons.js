import { load, save } from './storage.js';
import { formatPrice } from './format.js';

/*
 * Discount coupons.
 *
 * Coupons will be created and managed from the Trisori admin (coming later). Everything
 * goes through the functions below, so when the admin exists only `getCoupons` needs
 * to change (for example, to fetch the list from it).
 *
 * Coupon shape:
 * {
 *   code: 'WELCOME10',          // what the customer types (case-insensitive)
 *   type: 'percent' | 'fixed',  // 10 = 10% off, or $10 off
 *   value: 10,
 *   description: '10% off your order',
 *   active: true,               // the admin can switch a coupon off
 *   minSubtotal: 300,           // optional: minimum order amount
 *   expiresAt: 1767225599000,   // optional: time after which it stops working
 * }
 */

const COUPONS_KEY = 'trisori:coupons';

// Sample coupons so checkout can be tried before the admin exists.
export const SAMPLE_COUPONS = [
  { code: 'WELCOME10', type: 'percent', value: 10, description: '10% off your order', active: true },
  {
    code: 'TRISORI50',
    type: 'fixed',
    value: 50,
    minSubtotal: 300,
    description: '$50 off orders over $300',
    active: true,
  },
];

export async function getCoupons() {
  return load(COUPONS_KEY, SAMPLE_COUPONS);
}

// For the future admin.
export async function saveCoupons(coupons) {
  save(COUPONS_KEY, coupons);
}

export function computeDiscount(coupon, subtotal) {
  if (!coupon || subtotal <= 0) return 0;
  const raw = coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  return Math.round(Math.min(raw, subtotal) * 100) / 100;
}

// Returns the matching coupon, or throws an Error with a customer-friendly message.
export async function findCoupon(code, subtotal) {
  const wanted = code.trim().toUpperCase();
  if (!wanted) throw new Error('Please enter a promo code.');
  const coupons = await getCoupons();
  const coupon = coupons.find((c) => c.code.toUpperCase() === wanted);
  if (!coupon || coupon.active === false) throw new Error('This promo code isn’t valid.');
  if (coupon.expiresAt && Date.now() > coupon.expiresAt) throw new Error('This promo code has expired.');
  if (coupon.minSubtotal && subtotal < coupon.minSubtotal) {
    throw Object.assign(new Error('This code needs an order of at least {amount}.'), {
      vars: { amount: formatPrice(coupon.minSubtotal) },
    });
  }
  return coupon;
}
