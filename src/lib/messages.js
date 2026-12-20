/*
 * Contact messages: emailed to the store owner (through the API, see backend) and kept for the
 * admin panel (Admin → Messages).
 *
 * The panel copy is still kept in this browser's data store, so for now the panel only shows
 * messages sent from the browser it is opened in. Once messages are saved in the database,
 * the panel reads them from there.
 */
import { read, update, write } from './db.js';
import { api, apiAvailable } from './api.js';

const KEY = 'trisori:messages';
const NONE = [];

export class MessageError extends Error {}

const newId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export async function sendMessage(message) {
  const payload = { ...message, sentAt: new Date().toISOString(), page: window.location.href };

  // The email comes first: if it can't be sent, the customer is told and can try again.
  if (apiAvailable) {
    try {
      await api('/messages', { method: 'POST', body: message });
    } catch (err) {
      throw new MessageError(
        err instanceof TypeError
          ? 'We couldn’t reach our server. Please check your connection and try again.'
          : 'Something went wrong sending your message. Please try again.'
      );
    }
  } else {
    await new Promise((r) => setTimeout(r, 600));
  }

  try {
    update(KEY, NONE, (list) => [{ id: newId(), read: false, ...payload }, ...list]);
  } catch {
    // Already emailed: the panel copy failing (storage full) is not the customer's problem.
    if (!apiAvailable) throw new MessageError('Your message couldn’t be sent. Please try again, or call or email us.');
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
