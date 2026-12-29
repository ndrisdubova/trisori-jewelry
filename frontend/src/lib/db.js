import { useSyncExternalStore } from 'react';
import { apiAvailable } from './api.js';

export const ONLINE = apiAvailable;
export const dataKey = (name) => (ONLINE ? `trisori:db:${name}` : `trisori:${name}`);

const EVENT = 'trisori:db';
const cache = new Map();

export function read(key, fallback) {
  let raw = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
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
    throw new Error('This couldn’t be saved: the browser’s storage is full. Try a smaller photo.', { cause: e });
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
}

export function update(key, fallback, fn) {
  const next = fn(read(key, fallback));
  write(key, next);
  return next;
}

export function keysWithPrefix(prefix) {
  const keys = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k?.startsWith(prefix)) keys.push(k);
    }
  } catch {
  }
  return keys;
}

export function subscribe(callback) {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

export function useStored(key, fallback) {
  return useSyncExternalStore(subscribe, () => read(key, fallback));
}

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
