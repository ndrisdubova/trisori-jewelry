// The site's data store in this browser (localStorage).
//
// With the server (ONLINE: the backend in the backend folder, saving to MongoDB), the store is a
// copy of what the server has, so pages can show it straight away; each module (catalog, orders,
// messages, newsletter, settings) fetches from the server and sends changes to it.
// Without the server (the live site until VITE_API_URL is set), the store is the only copy.
// The two are kept under different keys (dataKey), so data saved in a browser before the server
// existed stays there until it is copied to the database (Admin → Settings → Database).
import { useSyncExternalStore } from 'react';
import { apiAvailable } from './api.js';

export const ONLINE = apiAvailable;
export const dataKey = (name) => (ONLINE ? `trisori:db:${name}` : `trisori:${name}`);

const EVENT = 'trisori:db';
const cache = new Map(); // key → { raw, value }, so unchanged data keeps the same object

export function read(key, fallback) {
  let raw = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    // storage unavailable
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value;
  let value = fallback;
  if (raw) {
    try {
      value = JSON.parse(raw);
    } catch {
      value = fallback;
    }
  }
  cache.set(key, { raw, value });
  return value;
}

export function write(key, value) {
  try {
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    // Most likely the browser's storage is full (e.g. too many uploaded photos).
    throw new Error('This couldn’t be saved: the browser’s storage is full. Try a smaller photo.', { cause: e });
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
}

export function update(key, fallback, fn) {
  const next = fn(read(key, fallback));
  write(key, next);
  return next;
}

// All keys starting with a prefix, e.g. every customer's orders.
export function keysWithPrefix(prefix) {
  const keys = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k?.startsWith(prefix)) keys.push(k);
    }
  } catch {
    // storage unavailable
  }
  return keys;
}

// Changes made here, or in another tab of the same browser, notify subscribers.
export function subscribe(callback) {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

// React hook: the stored value, updating whenever it changes. `fallback` must be a stable value.
export function useStored(key, fallback) {
  return useSyncExternalStore(subscribe, () => read(key, fallback));
}


// A number that goes up whenever any stored data changes. Lets admin pages recompute
// summaries that read many keys (all customers' orders, for example).
let version = 0;
if (typeof window !== 'undefined') {
  const bump = () => {
    version += 1;
  };
  window.addEventListener(EVENT, bump);
  window.addEventListener('storage', bump);
}
export function useDbVersion() {
  return useSyncExternalStore(subscribe, () => version);
}
