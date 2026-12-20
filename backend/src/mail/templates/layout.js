// Shared pieces of the store's emails: escaping, colours and the page around the content.
import { env } from '../../config/env.js';

// Everything a customer typed is escaped before it goes into the HTML.
export const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const COLORS = { gold: '#a7805a', ink: '#1d1d1f', muted: '#6e6e73', line: '#e5e5ea' };

// Dates in Albanian, in the store's time zone, 24-hour clock.
export const when = (ts) =>
  new Date(ts).toLocaleString('sq-AL', {
    timeZone: env.storeTimeZone,
    dateStyle: 'long',
    timeStyle: 'short',
    hourCycle: 'h23',
  });

export const sectionTitle = (text) =>
  `<div style="font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${COLORS.gold}">${text}</div>`;

// A label and value row; nothing when the value is empty. Values must already be escaped.
export const detail = (label, value) =>
  value
    ? `<tr><td style="padding:4px 12px 4px 0;color:${COLORS.muted};vertical-align:top;white-space:nowrap">${label}</td><td style="padding:4px 0;color:${COLORS.ink}">${value}</td></tr>`
    : '';

export const button = (href, label) =>
  `<a href="${esc(href)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:${COLORS.ink};color:#ffffff;text-decoration:none;font-weight:600">${label}</a>`;

// The whole email: dark header with title and subtitle, white card with `blocks`, note below.
export function page({ subject, title, subtitle, blocks, footer, lang = 'sq' }) {
  const { ink, gold, muted } = COLORS;
  return `<!doctype html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f7;padding:24px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden">
        <tr><td style="padding:22px 28px;background:${ink};color:#ffffff">
          <div style="font-size:13px;letter-spacing:0.35em;color:${gold}">TRISORI JEWELRY</div>
          <div style="margin-top:6px;font-size:24px;font-weight:700">${title}</div>
          <div style="margin-top:2px;color:#d2d2d7">${subtitle}</div>
        </td></tr>
        ${blocks.map((b) => `<tr><td style="padding:22px 28px 6px">${b}</td></tr>`).join('')}
        <tr><td style="padding:8px 28px 22px"></td></tr>
      </table>
      <div style="max-width:600px;margin-top:14px;color:${muted};font-size:12px">${footer}</div>
    </td></tr>
  </table>
</body>
</html>`;
}
