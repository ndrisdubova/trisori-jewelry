import { env } from '../../config/env.js';
import { countryName } from '../../config/delivery.js';
import { COLORS, FONTS, button, detail, esc, money, page, sectionTitle, when } from './layout.js';

const STEPS = [
  ['placed', 'Porosia u krye'],
  ['confirmed', 'U konfirmua'],
  ['preparing', 'Po përgatitet'],
  ['shipping', 'Në rrugë'],
  ['delivered', 'U dorëzua'],
];

const WORDS = {
  placed: {
    title: 'Porosinë e morëm',
    lead: 'Faleminderit për porosinë! E morëm dhe do t’ju shkruajmë sa herë që ndryshon gjendja e saj.',
  },
  confirmed: {
    title: 'Porosia u konfirmua',
    lead: 'Porosia juaj u konfirmua nga punëtoria jonë. Së shpejti fillojmë ta përgatisim.',
  },
  preparing: {
    title: 'Porosia po përgatitet',
    lead: 'Stolitë tuaja po lustrohen dhe po paketohen si dhuratë.',
  },
  shipping: {
    title: 'Porosia është në rrugë',
    lead: (total) => `Korrieri është në rrugë drejt jush. Ju lutemi kini gati ${total} në para në dorë.`,
  },
  delivered: {
    title: 'Porosia u dorëzua',
    lead: 'Porosia juaj u dorëzua. Faleminderit që zgjodhët Trisori Jewelry. Gëzojini stolitë tuaja!',
  },
  cancelled: {
    title: 'Porosia u anulua',
    lead: 'Porosia juaj u anulua. Nëse keni pyetje, thjesht përgjigjuni këtij emaili.',
  },
};

export const statusSubject = (order) => `${WORDS[order.status]?.title ?? 'Porosia juaj'} · ${order.id}`;

function progress(status) {
  if (status === 'cancelled') return '';
  const reached = STEPS.findIndex(([key]) => key === status);
  const rows = STEPS.map(([, label], i) => {
    const done = i <= reached;
    const mark = done
      ? `<span style="display:inline-block;width:20px;height:20px;line-height:20px;border-radius:50%;background:${COLORS.gold};color:#ffffff;text-align:center;font-size:12px">✓</span>`
      : `<span style="display:inline-block;width:18px;height:18px;border-radius:50%;border:1px solid ${COLORS.line}"></span>`;
    const style = i === reached ? `font-weight:700;color:${COLORS.ink}` : `color:${done ? COLORS.ink : COLORS.muted}`;
    return `<tr><td style="padding:5px 12px 5px 0;vertical-align:middle">${mark}</td><td style="padding:5px 0;${style}">${label}</td></tr>`;
  }).join('');
  return `${sectionTitle('Gjendja e porosisë')}<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:8px">${rows}</table>`;
}

function itemsBlock(order) {
  const rows = order.items
    .map((i) => {
      const engraving =
        (i.size ? `<div style="margin-top:3px;color:${COLORS.muted};font-size:13px">Madhësia: ${esc(String(i.size).replace('.', ','))}</div>` : '') +
        (i.personalization
          ? `<div style="margin-top:3px;color:${COLORS.muted};font-size:13px">Gdhendja: “${esc(i.personalization.text)}” · Shkronjat: ${esc(FONTS[i.personalization.font] ?? i.personalization.font)}</div>`
          : '');
      return `<tr>
        <td style="padding:10px 0;border-bottom:1px solid ${COLORS.line};vertical-align:top">
          <div style="font-weight:600;color:${COLORS.ink}">${esc(i.name)}</div>${engraving}
        </td>
        <td style="padding:10px 0 10px 12px;border-bottom:1px solid ${COLORS.line};vertical-align:top;color:${COLORS.ink};white-space:nowrap">× ${i.qty}</td>
        <td style="padding:10px 0 10px 12px;border-bottom:1px solid ${COLORS.line};vertical-align:top;text-align:right;color:${COLORS.ink};white-space:nowrap">${money(i.price * i.qty)}</td>
      </tr>`;
    })
    .join('');
  const discount =
    order.discount > 0
      ? `<tr><td style="padding:6px 0;color:${COLORS.muted}">Zbritja${order.coupon?.code ? ` (${esc(order.coupon.code)})` : ''}</td><td style="padding:6px 0;text-align:right;color:${COLORS.ink}">−${money(order.discount)}</td></tr>`
      : '';
  return `${sectionTitle('Porosia juaj')}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px">
      ${discount}
      <tr><td style="padding:6px 0;color:${COLORS.muted}">Dërgesa</td><td style="padding:6px 0;text-align:right;color:${COLORS.ink}">${deliveryText(order)}</td></tr>
      <tr><td style="padding:6px 0;font-weight:700;font-size:17px;color:${COLORS.ink}">Totali</td><td style="padding:6px 0;text-align:right;font-weight:700;font-size:17px;color:${COLORS.ink}">${money(order.total)}</td></tr>
    </table>
    <div style="margin-top:4px;color:${COLORS.muted};font-size:13px">Pagesa: para në dorë në dorëzim.</div>`;
}

const deliveryText = (order) => (order.delivery > 0 ? money(order.delivery) : 'Falas');

function addressBlock(address) {
  if (!address) return '';
  return `${sectionTitle('Adresa e dërgesës')}
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:6px">
      ${detail('Marrësi', esc(address.fullName))}
      ${detail('Telefoni', esc(address.phone))}
      ${detail('Adresa', esc(address.street))}
      ${detail('Qyteti', esc(address.city))}
      ${detail('Shteti', esc(countryName(address.country)))}
    </table>`;
}

export function orderStatusEmail(order, { name, link: orderLink }) {
  const words = WORDS[order.status] ?? WORDS.placed;
  const lead = typeof words.lead === 'function' ? words.lead(money(order.total)) : words.lead;
  const subject = statusSubject(order);
  const link = orderLink ?? `${env.siteUrl}/orders/${encodeURIComponent(order.id)}`;

  const html = page({
    subject,
    title: words.title,
    subtitle: `Porosia ${esc(order.id)} · ${esc(when(order.createdAt))}`,
    blocks: [
      `<div style="color:${COLORS.ink}">Përshëndetje ${esc(name)},</div>
       <div style="margin-top:10px;color:${COLORS.ink}">${esc(lead)}</div>`,
      progress(order.status),
      itemsBlock(order),
      addressBlock(order.address),
      `${button(link, 'Shikoni porosinë')}
       <div style="margin-top:12px;color:${COLORS.muted};font-size:13px">Keni pyetje? Përgjigjuni këtij emaili dhe ju shkruajmë sa më shpejt.</div>`,
    ].filter(Boolean),
    footer: 'Ky email ju u dërgua nga Trisori Jewelry sepse bëtë një porosi në faqen tonë.',
  });

  const reached = STEPS.findIndex(([key]) => key === order.status);
  const text = [
    words.title,
    `Porosia ${order.id} · ${when(order.createdAt)}`,
    '',
    `Përshëndetje ${name},`,
    '',
    lead,
    '',
    ...(order.status === 'cancelled'
      ? []
      : ['GJENDJA E POROSISË', ...STEPS.map(([, label], i) => `${i <= reached ? '[x]' : '[ ]'} ${label}`), '']),
    'POROSIA JUAJ',
    ...order.items.map(
      (i) =>
        `- ${i.name} × ${i.qty}: ${money(i.price * i.qty)}` +
        (i.size ? `\n  Madhësia: ${String(i.size).replace('.', ',')}` : '') +
        (i.personalization
          ? `\n  Gdhendja: "${i.personalization.text}" · Shkronjat: ${FONTS[i.personalization.font] ?? i.personalization.font}`
          : '')
    ),
    ...(order.discount > 0 ? [`Zbritja${order.coupon?.code ? ` (${order.coupon.code})` : ''}: −${money(order.discount)}`] : []),
    `Dërgesa: ${deliveryText(order)}`,
    `Totali: ${money(order.total)}`,
    'Pagesa: para në dorë në dorëzim',
    '',
    `Shikoni porosinë: ${link}`,
    '',
    'Keni pyetje? Përgjigjuni këtij emaili.',
  ].join('\n');

  return { subject, html, text };
}
