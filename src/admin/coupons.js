// Coupons in the admin: kept on the server (database), so every customer's checkout sees them.
import { useCallback, useEffect, useState } from 'react';
import { adminApi, useServerToken } from './server.js';
import { money } from './format.js';
import { KEYS } from '../lib/keys.js';
import { read } from '../lib/db.js';
import { getSubscribers } from '../lib/newsletter.js';
import { ADMIN_EMAIL } from './auth.js';

export const listCoupons = async () => (await adminApi('/admin/coupons')).coupons;
export const createCoupon = async (data) => (await adminApi('/admin/coupons', { method: 'POST', body: data })).coupon;
export const updateCoupon = async (id, data) =>
  (await adminApi(`/admin/coupons/${id}`, { method: 'PATCH', body: data })).coupon;
export const deleteCoupon = (id) => adminApi(`/admin/coupons/${id}`, { method: 'DELETE' });
// → { sent: [emails], failed: [emails], coupon }
export const sendCoupon = (id, { emails, lang, message }) =>
  adminApi(`/admin/coupons/${id}/send`, { method: 'POST', body: { emails, lang, message } });

// All coupons, reloading when the admin connects to the server.
export function useCoupons() {
  const token = useServerToken();
  const [state, setState] = useState({ coupons: [], loading: true, error: '' });

  const reload = useCallback(async () => {
    if (!token) return;
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      setState({ coupons: await listCoupons(), loading: false, error: '' });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: err.status === 401 ? '' : err.message }));
    }
  }, [token]);

  useEffect(() => {
    reload();
  }, [reload]);

  // After a change, put the server's copy in the list without reloading everything.
  const replace = useCallback(
    (coupon) =>
      setState((s) => ({
        ...s,
        coupons: s.coupons.some((c) => c.id === coupon.id)
          ? s.coupons.map((c) => (c.id === coupon.id ? coupon : c))
          : [coupon, ...s.coupons],
      })),
    []
  );
  const drop = useCallback((id) => setState((s) => ({ ...s, coupons: s.coupons.filter((c) => c.id !== id) })), []);

  return { ...state, connected: Boolean(token), reload, replace, drop };
}

// "15% off · orders over €100"
export function describe(c) {
  const off = c.type === 'percent' ? `${c.value}% off` : `${money(c.value)} off`;
  return c.minSubtotal > 0 ? `${off} · orders over ${money(c.minSubtotal)}` : off;
}

export const isExpired = (c) => Boolean(c.expiresAt && c.expiresAt < Date.now());

// Customers the admin may want to pick: accounts and newsletter sign-ups saved in this browser.
// (Until accounts move to the database, the admin can also type any email.)
export function knownCustomers() {
  const people = new Map();
  for (const u of Object.values(read(KEYS.users, {}) ?? {})) {
    const email = u?.email?.toLowerCase();
    if (email && email !== ADMIN_EMAIL) people.set(email, u.name || '');
  }
  for (const s of getSubscribers()) {
    const email = s.email?.toLowerCase();
    if (email && !people.has(email)) people.set(email, '');
  }
  return [...people].map(([email, name]) => ({ email, name })).sort((a, b) => a.email.localeCompare(b.email));
}

// The end date as the date input shows it (yyyy-mm-dd, local), and back (the end of that day).
export const toDateInput = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const fromDateInput = (value) => (value ? new Date(`${value}T23:59:59`).getTime() : null);
