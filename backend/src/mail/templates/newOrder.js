import { env } from '../../config/env.js';
import { countryName } from '../../config/delivery.js';
import { FONTS, esc, money as fmt, when } from './layout.js';

const GOLD = '#a7805a';
const INK = '#1d1d1f';
const MUTED = '#6e6e73';
const LINE = '#e5e5ea';

const row = (label, value, strong = false) => `
  <tr>
    <td style="padding:6px 0;color:${strong ? INK : MUTED};${strong ? 'font-weight:700;font-size:17px;' : ''}">${label}</td>
    <td style="padding:6px 0;text-align:right;color:${INK};${strong ? 'font-weight:700;font-size:17px;' : ''}">${value}</td>
  </tr>`;

const detail = (label, value) =>
  value
    ? `<tr><td style="padding:4px 12px 4px 0;color:${MUTED};vertical-align:top;white-space:nowrap">${label}</td><td style="padding:4px 0;color:${INK}">${value}</td></tr>`
    : '';

export function newOrderEmail(order) {
  const { id, items, subtotal, discount, delivery = 0, total, coupon, address, customer, createdAt } = order;
  const pieces = items.reduce((n, i) => n + i.qty, 0);
  const subject = `Porosi e re ${id} · ${fmt(total)}`;

  const itemRows = items
    .map((i) => {
      const engraving = (i.size ? `<div style="margin-top:3px;color:${MUTED};font-size:13px">Madhësia: ${esc(String(i.size).replace('.', ','))}</div>` : '') + (i.personalization
        ? `<div style="margin-top:3px;color:${MUTED};font-size:13px">Gdhendja: “${esc(i.personalization.text)}” · Shkronjat: ${esc(FONTS[i.personalization.font] ?? i.personalization.font)}</div>`
        : '');
      return `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid ${LINE};vertical-align:top">
          <div style="font-weight:600;color:${INK}">${esc(i.name)}</div>
          ${i.material ? `<div style="color:${MUTED};font-size:13px">${esc(i.material)}</div>` : ''}
          ${engraving}
        </td>
        <td style="padding:12px 0 12px 12px;border-bottom:1px solid ${LINE};vertical-align:top;text-align:center;color:${INK};white-space:nowrap">× ${i.qty}</td>
        <td style="padding:12px 0 12px 12px;border-bottom:1px solid ${LINE};vertical-align:top;text-align:right;color:${INK};white-space:nowrap">${fmt(i.price * i.qty)}</td>
      </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="sq">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f7;padding:24px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden">
        <tr><td style="padding:22px 28px;background:${INK};color:#ffffff">
          <div style="font-size:13px;letter-spacing:0.35em;color:${GOLD}">TRISORI JEWELRY</div>
          <div style="margin-top:6px;font-size:24px;font-weight:700">Porosi e re: ${esc(id)}</div>
          <div style="margin-top:2px;color:#d2d2d7">${esc(when(createdAt))} · ${pieces} copë · ${fmt(total)}</div>
        </td></tr>

        <tr><td style="padding:24px 28px 8px">
          <div style="font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${GOLD}">Produktet</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${itemRows}</table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px">
            ${row('Nëntotali', fmt(subtotal))}
            ${discount > 0 ? row(`Zbritja${coupon?.code ? ` (${esc(coupon.code)})` : ''}`, `−${fmt(discount)}`) : ''}
            ${row('Dërgesa', delivery > 0 ? fmt(delivery) : 'Falas')}
            ${row('Totali', fmt(total), true)}
          </table>
          <div style="margin-top:10px;padding:10px 14px;border-radius:10px;background:#fbf6ef;color:${INK}">
            Pagesa: <strong>para në dorë në dorëzim</strong>. Korrieri arkëton ${fmt(total)}.
          </div>
        </td></tr>

        <tr><td style="padding:20px 28px 8px">
          <div style="font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${GOLD}">Dërgesa</div>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:6px">
            ${detail('Marrësi', esc(address.fullName))}
            ${detail('Telefoni', `<a href="tel:${esc(address.phone.replace(/[^\d+]/g, ''))}" style="color:${INK}">${esc(address.phone)}</a>`)}
            ${detail('Adresa', esc(address.street))}
            ${detail('Qyteti', esc(address.city))}
            ${detail('Shteti', esc(countryName(address.country)))}
            ${detail('Shënime', esc(address.notes))}
          </table>
        </td></tr>

        <tr><td style="padding:20px 28px 8px">
          <div style="font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${GOLD}">Klienti</div>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:6px">
            ${detail('Emri', esc(customer.name))}
            ${customer.email ? detail('Email', `<a href="mailto:${esc(customer.email)}" style="color:${INK}">${esc(customer.email)}</a>`) : ''}
            ${detail('Llogaria', customer.guest ? 'Pa llogari' : 'Me llogari')}
          </table>
        </td></tr>

        <tr><td style="padding:24px 28px 28px">
          <a href="${esc(env.adminOrdersUrl)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:${INK};color:#ffffff;text-decoration:none;font-weight:600">Hap porositë në panel</a>
        </td></tr>
      </table>
      <div style="max-width:600px;margin-top:14px;color:${MUTED};font-size:12px">
        Ky email u dërgua automatikisht nga faqja e Trisori Jewelry kur u bë porosia.
      </div>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    `Porosi e re: ${id}`,
    when(createdAt),
    '',
    'PRODUKTET',
    ...items.map(
      (i) =>
        `- ${i.name} × ${i.qty}: ${fmt(i.price * i.qty)}` +
        (i.size ? `\n  Madhësia: ${String(i.size).replace('.', ',')}` : '') +
        (i.personalization
          ? `\n  Gdhendja: "${i.personalization.text}" · Shkronjat: ${FONTS[i.personalization.font] ?? i.personalization.font}`
          : '')
    ),
    '',
    `Nëntotali: ${fmt(subtotal)}`,
    ...(discount > 0 ? [`Zbritja${coupon?.code ? ` (${coupon.code})` : ''}: −${fmt(discount)}`] : []),
    `Dërgesa: ${delivery > 0 ? fmt(delivery) : 'Falas'}`,
    `Totali: ${fmt(total)}`,
    'Pagesa: para në dorë në dorëzim',
    '',
    'DËRGESA',
    `Marrësi: ${address.fullName}`,
    `Telefoni: ${address.phone}`,
    `Adresa: ${address.street}`,
    `Qyteti: ${address.city}`,
    ...(countryName(address.country) ? [`Shteti: ${countryName(address.country)}`] : []),
    ...(address.notes ? [`Shënime: ${address.notes}`] : []),
    '',
    'KLIENTI',
    `Emri: ${customer.name}`,
    ...(customer.email ? [`Email: ${customer.email}`] : []),
    `Llogaria: ${customer.guest ? 'Pa llogari' : 'Me llogari'}`,
    '',
    `Hap porositë në panel: ${env.adminOrdersUrl}`,
  ].join('\n');

  return { subject, html, text };
}
