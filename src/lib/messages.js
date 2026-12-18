/*
 * Contact messages → Trisori admin (Admin → Messages).
 *
 * For now messages are kept in this browser's data store, where the admin reads them.
 * When the backend exists, set its address in a `.env` file:
 *
 *   VITE_CONTACT_ENDPOINT=https://your-server.example.com/api/messages
 *
 * and every message is POSTed there as JSON instead.
 */
import { read, update, write } from './db.js';

const ENDPOINT = import.meta.env.VITE_CONTACT_ENDPOINT;
const KEY = 'trisori:messages';
const NONE = [];

export class MessageError extends Error {}

const newId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export async function sendMessage(message) {
  const payload = { ...message, sentAt: new Date().toISOString(), page: window.location.href };

  if (ENDPOINT) {
    let response;
    try {
      response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new MessageError('We couldn’t reach our server. Please check your connection and try again.');
    }
    if (!response.ok) {
      throw new MessageError('Something went wrong sending your message. Please try again.');
    }
    return;
  }

  await new Promise((r) => setTimeout(r, 600));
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

const save = (list) => write(KEY, list);

export const markMessage = (id, isRead) =>
  save(getMessages().map((m) => (m.id === id ? { ...m, read: isRead } : m)));

export const markAllRead = () => save(getMessages().map((m) => ({ ...m, read: true })));

export const deleteMessage = (id) => save(getMessages().filter((m) => m.id !== id));
