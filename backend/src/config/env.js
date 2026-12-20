// Settings from the environment (backend/.env locally), checked once at start-up.

const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing ${name}. Copy backend/.env.example to backend/.env and fill it in.`);
  }
  return value;
};

const optional = (name, fallback = '') => process.env[name]?.trim() || fallback;

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT) || 4000,
  mongoUri: required('MONGODB_URI'),
  clientOrigins: optional('CLIENT_ORIGIN', 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),

  // Email. Without SMTP_HOST, emails are saved as files in backend/mail-previews instead of sent.
  ownerEmail: optional('OWNER_EMAIL'),
  mailFrom: optional('MAIL_FROM', 'Trisori Jewelry <no-reply@localhost>'),
  smtp: {
    host: optional('SMTP_HOST'),
    port: Number(process.env.SMTP_PORT) || 587,
    secure: optional('SMTP_SECURE') === 'true', // true for port 465
    user: optional('SMTP_USER'),
    pass: optional('SMTP_PASS'),
  },
  adminOrdersUrl: optional('ADMIN_ORDERS_URL', 'http://localhost:5173/admin/orders'),
  storeTimeZone: optional('STORE_TIMEZONE', 'Europe/Tirane'),

  // The website's address, for links in emails to customers (e.g. "Shop now" with their code).
  siteUrl: optional('SITE_URL', optional('CLIENT_ORIGIN', 'http://localhost:5173').split(',')[0].trim()).replace(
    /\/+$/,
    ''
  ),

  // Admin sign-in on the server (coupons). ADMIN_PASSWORD_HASH comes from `npm run hash-password`.
  // ADMIN_TOKEN_SECRET signs the admin's sign-in tokens: a long random value.
  adminEmail: optional('ADMIN_EMAIL', 'admin@trisori.com').toLowerCase(),
  adminPasswordHash: optional('ADMIN_PASSWORD_HASH'),
  adminTokenSecret: optional('ADMIN_TOKEN_SECRET'),
});

export const isProduction = env.nodeEnv === 'production';
