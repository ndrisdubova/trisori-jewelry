import { formatEuro, formatPrice } from '../data/products.js';
import { currentLang, currentLocale, translate } from '../i18n/core.js';

export { formatPrice };

// Dates and times in the visitor's language.
export const formatDate = (ts) =>
  new Date(ts).toLocaleDateString(currentLocale(), { month: 'short', day: 'numeric', year: 'numeric' });

export const formatTime = (ts) =>
  new Date(ts).toLocaleTimeString(currentLocale(), { hour: 'numeric', minute: '2-digit' });

export const formatDateTime = (ts) =>
  translate(currentLang(), '{date} at {time}', { date: formatDate(ts), time: formatTime(ts) });

// Amounts in euros. They may have cents once a percentage discount is applied:
// whole amounts show none (€50), others always two (€918.50).
export const formatMoney = (n = 0) => formatEuro(n || 0, Number.isInteger(n || 0) ? 0 : 2);

export const firstName = (name = '') => name.trim().split(/\s+/)[0] || '';

export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Only allow redirects back into this site (never to another website).
export const safeNext = (next) =>
  typeof next === 'string' &&
  next.startsWith('/') &&
  !next.startsWith('//') &&
  !next.includes('\\') && // browsers read "/\\evil.com" as "//evil.com"
  // eslint-disable-next-line no-control-regex -- control characters and spaces are not allowed
  !/[\u0000-\u001f\s]/.test(next)
    ? next
    : '/';
