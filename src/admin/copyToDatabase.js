import { keysWithPrefix, read, useStored, write } from '../lib/db.js';
import { isMediaRef, readLocalMedia, uploadMedia } from '../lib/media.js';
import { startingProducts } from '../lib/catalog.js';
import { adminApi } from './server.js';
import { ADMIN_EMAIL } from './auth.js';
import { refreshAdminData } from './data.js';

const DONE_KEY = 'trisori:copied-to-database';

function localData() {
  const users = read('trisori:users', {}) ?? {};
  const orders = keysWithPrefix('trisori:orders:').flatMap((key) => {
    const email = key.slice('trisori:orders:'.length);
    return (read(key, []) ?? []).map((o) => ({ ...o, customer: { email, name: users[email]?.name ?? email } }));
  });
  return {
    products: read('trisori:catalog', null),
    orders,
    messages: read('trisori:messages', []) ?? [],
    subscribers: read('trisori:newsletter', []) ?? [],
    users: Object.values(users).filter((u) => u?.email && u.email !== ADMIN_EMAIL && u.salt && u.hash),
    admin: users[ADMIN_EMAIL] ?? null,
  };
}

export function localSummary() {
  const d = localData();
  return {
    products: d.products?.length ?? 0,
    customProducts: d.products !== null,
    orders: d.orders.length,
    messages: d.messages.length,
    subscribers: d.subscribers.length,
    users: d.users.length,
  };
}

export const hasLocalData = () => {
  const s = localSummary();
  return s.customProducts || s.orders + s.messages + s.subscribers + s.users > 0;
};

export const useCopiedAt = () => useStored(DONE_KEY, null);
export const dismissCopy = () => write(DONE_KEY, -1);

async function uploadAll(refs, onProgress) {
  const map = new Map();
  const list = [...new Set(refs.filter(isMediaRef))];
  for (const [i, ref] of list.entries()) {
    onProgress?.(`Uploading photos and videos (${i + 1} of ${list.length})…`);
    const blob = await readLocalMedia(ref);
    if (blob) map.set(ref, await uploadMedia(blob));
  }
  return map;
}

export async function copyToDatabase({ initialized, onProgress } = {}) {
  const d = localData();
  const mediaRefs = [
    ...(d.products ?? []).flatMap((p) => [p.image, ...(p.gallery ?? []), p.video]),
    ...d.orders.flatMap((o) => o.items.map((i) => i.image)),
  ].filter(Boolean);
  const media = await uploadAll(mediaRefs, onProgress);
  const swap = (ref) => (ref && media.has(ref) ? media.get(ref) : ref);
  const usable = (ref) => (ref && isMediaRef(ref) ? undefined : ref);

  const products = d.products
    ? d.products.map((p) => ({
        ...p,
        image: swap(p.image),
        gallery: p.gallery?.map(swap).filter((r) => usable(r)),
        video: usable(swap(p.video)),
      }))
    : initialized
      ? undefined
      : startingProducts();

  onProgress?.('Copying…');
  const result = await adminApi('/admin/import', {
    method: 'POST',
    body: {
      ...(products ? { products } : {}),
      orders: d.orders.map((o) => ({ ...o, items: o.items.map((i) => ({ ...i, image: usable(swap(i.image)) })) })),
      messages: d.messages,
      subscribers: d.subscribers,
      users: d.users,
    },
  });

  if (d.admin?.name || d.admin?.photo) {
    await adminApi('/auth/me', {
      method: 'PATCH',
      body: { name: d.admin.name || 'Administrator', ...(d.admin.photo ? { photo: d.admin.photo } : {}) },
    }).catch(() => {});
  }

  write(DONE_KEY, Date.now());
  await refreshAdminData().catch(() => {});
  return { ...result, products: products?.length ?? 0, media: media.size };
}
