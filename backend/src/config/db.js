import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';

const SCHEMA = new URL('../db/schema.sql', import.meta.url);

let pool = null;

export const db = () => {
  if (!pool) throw new Error('The database is not connected.');
  return pool;
};

export async function query(sql, params = []) {
  const [rows] = await db().query(sql, params);
  return rows;
}

export async function one(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] ?? null;
}

export async function transaction(work) {
  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

export const isDuplicate = (err) => err?.code === 'ER_DUP_ENTRY' || err?.errno === 1062;

export const toJson = (value) => (value === undefined || value === null ? null : JSON.stringify(value));

export function fromJson(value, fallback = null) {
  if (value === null || value === undefined) return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

const NEW_COLUMNS = [
  ['coupons', 'max_uses', 'INT NULL AFTER min_subtotal'],
  ['subscribers', 'unsubscribe_token', 'CHAR(32) NULL, ADD KEY subscribers_token (unsubscribe_token)'],
  ['newsletter_campaigns', 'audience', "VARCHAR(20) NOT NULL DEFAULT 'subscribers' AFTER button_url"],
  ['newsletter_campaigns', 'recipients', 'MEDIUMTEXT NULL AFTER audience'],
  ['newsletter_deliveries', 'token', 'CHAR(32) NULL, ADD KEY newsletter_deliveries_token (token)'],
  ['orders', 'guest', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER address'],
  ['orders', 'access_key', 'CHAR(32) NULL AFTER guest'],
];

async function addNewColumns(conn) {
  for (const [table, column, definition] of NEW_COLUMNS) {
    const [found] = await conn.query(
      'SELECT 1 AS x FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?',
      [table, column]
    );
    if (!found.length) {
      await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
      console.log(`Database: added ${table}.${column}`);
    }
  }
}

async function createTables(conn) {
  const sql = await readFile(SCHEMA, 'utf8');
  const statements = sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const statement of statements) await conn.query(statement);
  await addNewColumns(conn);
}

export async function connectDB({ host, port, socket, user, password, database }) {
  pool = mysql.createPool({
    ...(socket ? { socketPath: socket } : { host, port }),
    user,
    password,
    database,
    charset: 'utf8mb4_unicode_ci',
    connectionLimit: 10,
    waitForConnections: true,
    decimalNumbers: true,
    enableKeepAlive: true,
  });
  try {
    await createTables(pool);
  } catch (err) {
    await pool.end().catch(() => {});
    pool = null;
    throw err;
  }
  console.log(`MySQL connected: ${user}@${socket || `${host}:${port}`}/${database}`);
  return pool;
}

export async function pingDB() {
  if (!pool) return false;
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export async function disconnectDB() {
  if (pool) await pool.end();
  pool = null;
}
