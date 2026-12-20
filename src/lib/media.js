// Uploaded product photos and videos.
// With the server they are uploaded to the database and products refer to them as "/api/media/<id>".
// Without it they are kept in the browser's IndexedDB (which holds large files, unlike
// localStorage) and products refer to them as "media:<id>". Links (https://…) are used as they are.
import { useEffect, useState } from 'react';
import { ONLINE } from './db.js';
import { apiUrl } from './api.js';
import { adminApi } from '../admin/server.js';

const DB_NAME = 'trisori-media';
const STORE = 'files';
const PREFIX = 'media:';

export const MAX_EXTRA_PHOTOS = 4; // besides the required main photo
export const MAX_VIDEO_MB = 60;

let dbPromise;
function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error ?? new Error('Storage is full.'));
  });
}

export const isMediaRef = (src) => typeof src === 'string' && src.startsWith(PREFIX);

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const isServerRef = (src) => typeof src === 'string' && src.startsWith('/api/media/');

export async function saveMedia(blob) {
  if (ONLINE) return uploadMedia(blob);
  const id = newId();
  try {
    await tx('readwrite', (s) => s.put(blob, id));
  } catch (e) {
    throw new Error('This file couldn’t be saved in the browser. It may be too large.', { cause: e });
  }
  return PREFIX + id;
}

// Sends a file to the server; returns its "/api/media/<id>".
export async function uploadMedia(blob) {
  try {
    return (await adminApi('/admin/media', { method: 'POST', raw: blob })).ref;
  } catch (e) {
    throw new Error(`This file couldn’t be uploaded: ${e.message}`, { cause: e });
  }
}

// A file kept in this browser (for copying it to the database), or null.
export function readLocalMedia(ref) {
  if (!isMediaRef(ref)) return Promise.resolve(null);
  return tx('readonly', (s) => s.get(ref.slice(PREFIX.length))).catch(() => null);
}

export async function deleteMedia(ref) {
  if (!isMediaRef(ref)) return;
  urls.delete(ref);
  await tx('readwrite', (s) => s.delete(ref.slice(PREFIX.length))).catch(() => {});
}

// ref → object URL, kept for the session so pictures don't flicker between pages.
const urls = new Map();
const pending = new Map();

export function resolveMedia(src) {
  if (!isMediaRef(src)) return Promise.resolve(src);
  if (urls.has(src)) return Promise.resolve(urls.get(src));
  if (!pending.has(src)) {
    pending.set(
      src,
      tx('readonly', (s) => s.get(src.slice(PREFIX.length)))
        .then((blob) => {
          const url = blob ? URL.createObjectURL(blob) : '';
          urls.set(src, url);
          return url;
        })
        .catch(() => '')
        .finally(() => pending.delete(src))
    );
  }
  return pending.get(src);
}

// React hook: a usable URL for a link or an uploaded file ('' while an upload is loading).
export function useMediaSrc(src) {
  if (isServerRef(src)) src = apiUrl(src);
  const known = isMediaRef(src) ? (urls.get(src) ?? '') : (src ?? '');
  const [loaded, setLoaded] = useState({ src, url: known });
  useEffect(() => {
    if (!isMediaRef(src) || urls.has(src)) return undefined;
    let alive = true;
    resolveMedia(src).then((url) => alive && setLoaded({ src, url }));
    return () => {
      alive = false;
    };
  }, [src]);
  if (!isMediaRef(src)) return src ?? '';
  return urls.get(src) ?? (loaded.src === src ? loaded.url : '');
}

// Shrinks a photo so its longest side is at most `max` pixels (JPEG), keeping its shape.
export function shrinkPhoto(file, max = 1400) {
  return new Promise((resolve, reject) => {
    if (!file?.type.startsWith('image/')) {
      reject(new Error('Please choose a photo (JPG, PNG, WebP or HEIC).'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('That photo couldn’t be prepared.'))), 'image/jpeg', 0.86);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That photo couldn’t be opened. Please try another one.'));
    };
    img.src = url;
  });
}

export function checkVideo(file) {
  if (!file?.type.startsWith('video/')) throw new Error('Please choose a video file (MP4, MOV or WebM).');
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
    throw new Error(`That video is larger than ${MAX_VIDEO_MB} MB. Please choose a shorter or smaller one.`);
  }
}

// Every photo and the video of a product, in order: main photo first.
export const productMedia = (product) => [
  ...[product.image, ...(product.gallery ?? [])].filter(Boolean).map((src) => ({ type: 'image', src })),
  ...(product.video ? [{ type: 'video', src: product.video }] : []),
];
