/*
 * Contact messages (Admin → Messages).
 *
 * With the server, a message is saved in the database and emailed to the store owner; the admin
 * panel reads them from the database. Without it, messages are kept in this browser.
 */
import { ONLINE, dataKey, read, update, write } from './db.js';
import { api } from './api.js';
import { adminApi } from '../admin/server.js';

const KEY = dataKey('messages');
const NONE = [];

export class MessageError extends Error {}

const newId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export async function sendMessage(message) {
  if (ONLINE) {
    try {
      await api('/messages', { method: 'POST', body: { ...message, page: window.location.href } });
    } catch (err) {
      throw new MessageError(
        err instanceof TypeError
          ? 'We couldn’t reach our server. Please check your connection and try again.'
          : 'Something went wrong sending your message. Please try again.'
      );
    }
    return;
  }

  await new Promise((r) => setTimeout(r, 600));
  const payload = { ...message, sentAt: new Date().toISOString(), page: window.location.href };
  try {
    update(KEY, NONE, (list) => [{ id: newId(), read: false, ...payload }, ...list]);
  } catch {
    throw new MessageError('Your message couldn’t be sent. Please try again, or call or email us.');
  }
}

/* ---------- Admin ---------- */

// Older messages were saved without an id or read flag; give them one so they can be managed.
export const getMessages = () =>
  read(KEY, NONE).map((m, i) => ({ read: false, ...m, id: m.id ?? `legacy-${i}-${m.sentAt}` }));

export const MESSAGES_KEY = KEY;

export async function refreshMessages() {
  if (ONLINE) write(KEY, (await adminApi('/admin/messages')).messages);
}

// Changes show at once; with the server they are then saved there (and undone if that fails).
async function change(next, send) {
  const before = read(KEY, NONE);
  write(KEY, next);
  if (!ONLINE) return;
  try {
    await send();
  } catch (err) {
    write(KEY, before);
    throw err;
  }
}

export const markMessage = (id, isRead) =>
  change(
    getMessages().map((m) => (m.id === id ? { ...m, read: isRead } : m)),
    () => adminApi(`/admin/messages/${id}`, { method: 'PATCH', body: { read: isRead } })
  );

export const markAllRead = () =>
  change(
    getMessages().map((m) => ({ ...m, read: true })),
    () => adminApi('/admin/messages/read-all', { method: 'POST' })
  );

export const deleteMessage = (id) =>
  change(
    getMessages().filter((m) => m.id !== id),
    () => adminApi(`/admin/messages/${id}`, { method: 'DELETE' })
  );
