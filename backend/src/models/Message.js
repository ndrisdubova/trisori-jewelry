import { query } from '../config/db.js';

export const messagePublic = (r) => ({
  id: String(r.id),
  name: r.name,
  email: r.email,
  phone: r.phone,
  reason: r.reason,
  piece: r.piece,
  message: r.message,
  page: r.page,
  read: Boolean(r.is_read),
  sentAt: r.sent_at,
});

export async function addMessage(m) {
  const result = await query(
    'INSERT INTO messages (name, email, phone, reason, piece, message, page, is_read, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [m.name ?? '', m.email ?? '', m.phone ?? '', m.reason ?? '', m.piece ?? '', m.message ?? '', m.page ?? '', m.read ? 1 : 0, m.sentAt]
  );
  return result.insertId;
}

export const listMessages = async () =>
  (await query('SELECT * FROM messages ORDER BY sent_at DESC, id DESC')).map(messagePublic);
