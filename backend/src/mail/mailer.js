// Sends email through SMTP (any provider: Gmail, Resend, Brevo, your domain's host...).
// Without SMTP settings nothing is sent: each email is saved as an .html file in
// backend/mail-previews so you can open it and see exactly what would arrive.
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const PREVIEW_DIR = fileURLToPath(new URL('../../mail-previews/', import.meta.url));

export const mailMode = () => (env.smtp.host ? 'smtp' : 'preview');

let transport;
function getTransport() {
  transport ??= nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  });
  return transport;
}

async function savePreview({ to, subject, html }) {
  await mkdir(PREVIEW_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const slug = subject.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60);
  // The recipient is in the name too: several emails can be saved within the same millisecond.
  const who = String(to).replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40);
  const file = `${PREVIEW_DIR}${stamp}-${slug}-${who}.html`;
  const header = `<!-- To: ${to} | Subject: ${subject} -->\n`;
  await writeFile(file, header + html);
  console.log(`Email not sent (no SMTP settings), saved for preview: ${file}`);
  return { preview: file };
}

// { to, subject, html, text, replyTo }
export async function sendMail(message) {
  if (mailMode() === 'preview') return savePreview(message);
  const info = await getTransport().sendMail({ from: env.mailFrom, ...message });
  return { messageId: info.messageId };
}

// Checks the SMTP login at start-up, so a wrong password shows up right away.
export async function verifyMailer() {
  if (mailMode() === 'preview') {
    console.warn('Email: no SMTP settings, emails are saved in backend/mail-previews instead of sent.');
    return;
  }
  try {
    await getTransport().verify();
    console.log(`Email: sending through ${env.smtp.host}`);
  } catch (err) {
    console.error(`Email: could not log in to ${env.smtp.host}: ${err.message}`);
  }
}
