import { fromJson, one, query, toJson } from '../config/db.js';

export async function getSetting(name, fallback) {
  const row = await one('SELECT value FROM settings WHERE name = ?', [name]);
  return row ? fromJson(row.value, fallback) : fallback;
}

export const setSetting = (name, value, conn) =>
  (conn ?? { query })
    .query('INSERT INTO settings (name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = ?', [
      name,
      toJson(value),
      toJson(value),
    ]);
