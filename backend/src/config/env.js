import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing ${name}. Copy backend/.env.example to backend/.env and fill it in.`);
  }
  return value;
};

const optional = (name, fallback = '') => process.env[name]?.trim() || fallback;

const siteUrl = optional('SITE_URL', optional('CLIENT_ORIGIN', 'http://localhost:5173').split(',')[0].trim()).replace(
  /\/+$/,
  ''
);

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT) || 4000,
  db: {
    host: optional('DB_HOST', 'localhost'),
    socket: optional('DB_SOCKET'),
    port: Number(process.env.DB_PORT) || 3306,
    database: required('DB_NAME'),
    user: required('DB_USER'),
    password: process.env.DB_PASSWORD ?? '',
  },
  clientOrigins: optional('CLIENT_ORIGIN', 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),

  ownerEmail: optional('OWNER_EMAIL'),
  mailFrom: optional('MAIL_FROM', 'Trisori Jewelry <no-reply@localhost>'),
  smtp: {
    host: optional('SMTP_HOST'),
    port: Number(process.env.SMTP_PORT) || 587,
    secure: optional('SMTP_SECURE') === 'true',
    user: optional('SMTP_USER'),
    pass: optional('SMTP_PASS'),
  },
  adminOrdersUrl: optional('ADMIN_ORDERS_URL', 'http://localhost:5173/admin/orders'),
  storeTimeZone: optional('STORE_TIMEZONE', 'Europe/Tirane'),

  siteUrl,
  publicApiUrl: optional('PUBLIC_API_URL', `${siteUrl}/api`).replace(/\/+$/, ''),

  newsletterPauseMs: Math.max(0, Number(process.env.NEWSLETTER_PAUSE_MS ?? 1500) || 0),

  adminEmail: optional('ADMIN_EMAIL', 'admin@trisori.com').toLowerCase(),
  adminPasswordHash: optional('ADMIN_PASSWORD_HASH'),
  adminTokenSecret: optional('ADMIN_TOKEN_SECRET'),
});

export const isProduction = env.nodeEnv === 'production';
