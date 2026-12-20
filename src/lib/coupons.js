import { load, remove, save } from './storage.js';
import { formatMoney } from './format.js';
import { api, apiAvailable } from './api.js';

/*
 * Discount coupons.
 *
 * With the server (backend folder), coupons live in the database and are made in Admin → Coupons:
 * codes for everyone, or personal codes only certain customers can use, emailed to them.
 * The website checks a code with the server at checkout. Without the server (the live site until
 * VITE_API_URL is set), the sample coupons below work instead.
 *
 * Coupon shape (as the website uses it):
 * {
 *   code: 'WELCOME10',          // what the customer types (case-insensitive)
 *   type: 'percent' | 'fixed',  // 10 = 10% off, or €10 off
 *   value: 10,
 *   minSubtotal: 300,           // optional: minimum order amount
 *   expiresAt: 1767225599000,   // optional: time after which it stops working
 * }
 */

// Sample coupons, used only when the website has no server.
const SAMPLE_COUPONS = [
  { code: 'WELCOME10', type: 'percent', value: 10 },
  { code: 'TRISORI50', type: 'fixed', value: 50, minSubtotal: 300 },
];

export function computeDiscount(coupon, subtotal) {
  if (!coupon || subtotal <= 0) return 0;
  const raw = coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  return Math.round(Math.min(raw, subtotal) * 100) / 100;
}

// "10% off your order", "€50 off orders over €300": English text and values, for t().
export function describeCoupon(coupon) {
  const off = coupon.type === 'percent' ? 'percent' : 'amount';
  const vars = { percent: coupon.value, amount: formatMoney(coupon.value), min: formatMoney(coupon.minSubtotal) };
  if (coupon.minSubtotal > 0) {
    return off === 'percent'
      ? { text: '{percent}% off orders over {min}', vars }
      : { text: '{amount} off orders over {min}', vars };
  }
  return off === 'percent' ? { text: '{percent}% off your order', vars } : { text: '{amount} off your order', vars };
}

// Translatable errors, with values for their {placeholders}.
const problem = (text, vars) => Object.assign(new Error(text), vars ? { vars } : {});

const REASONS = {
  invalid: () => problem('This promo code isn’t valid.'),
  other_account: () => problem('This code belongs to another account. Sign in with the email it was sent to.'),
  expired: () => problem('This promo code has expired.'),
  used: () => problem('You’ve already used this code.'),
  min_subtotal: (d) => problem('This code needs an order of at least {amount}.', { amount: formatMoney(d.minSubtotal) }),
  too_many: () => problem('Too many tries. Please wait a few minutes and try again.'),
};

// Returns the coupon for this code, or throws an Error with a customer-friendly message.
// `email` is the signed-in customer's: personal codes only work for their own customers.
export async function findCoupon(code, subtotal, email) {
  const wanted = code.trim().toUpperCase();
  if (!wanted) throw problem('Please enter a promo code.');

  if (apiAvailable) {
    try {
      const { coupon } = await api('/coupons/check', { method: 'POST', body: { code: wanted, email, subtotal } });
      return coupon;
    } catch (err) {
      const why = err.data?.reason;
      if (why && REASONS[why]) throw REASONS[why](err.data);
      throw problem('We couldn’t check this code. Please try again.');
    }
  }

  const coupon = SAMPLE_COUPONS.find((c) => c.code === wanted);
  if (!coupon) throw REASONS.invalid();
  if (coupon.expiresAt && Date.now() > coupon.expiresAt) throw REASONS.expired();
  if (coupon.minSubtotal && subtotal < coupon.minSubtotal) throw REASONS.min_subtotal(coupon);
  return coupon;
}

/* ---------- A code from an email link (…/collections?promo=CODE) ---------- */
// Kept in this browser until checkout, where it is filled in and applied.

const PROMO_KEY = 'trisori:promo';

export const rememberPromo = (code) => save(PROMO_KEY, String(code).trim().toUpperCase().slice(0, 40));
export const rememberedPromo = () => load(PROMO_KEY, '');
export const forgetPromo = () => remove(PROMO_KEY);
