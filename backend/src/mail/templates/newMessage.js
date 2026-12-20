// "New message" email to the store owner (from the website's contact form), in Albanian.
import { env } from '../../config/env.js';
import { COLORS, button, detail, esc, page, sectionTitle, when } from './layout.js';

// The contact form's reasons, as the website sends them, in Albanian.
export const REASONS = {
  'A question about a piece': 'Një pyetje për një stoli',
  Sizing: 'Masat',
  'Care & repairs': 'Kujdesi dhe riparimet',
  'Something else': 'Diçka tjetër',
};

export function newMessageEmail(msg) {
  const reason = REASONS[msg.reason] ?? msg.reason;
  const subject = `Mesazh i ri nga ${msg.name}: ${reason}`;
  const adminMessagesUrl = env.adminOrdersUrl.replace(/\/orders\/?$/, '/messages');

  const html = page({
    subject,
    title: `Mesazh i ri nga ${esc(msg.name)}`,
    subtitle: `${esc(when(msg.sentAt))} · ${esc(reason)}`,
    blocks: [
      `${sectionTitle('Mesazhi')}
       ${msg.piece ? `<div style="margin-top:8px;color:${COLORS.muted}">Për stolinë: <strong style="color:${COLORS.ink}">${esc(msg.piece)}</strong></div>` : ''}
       <div style="margin-top:10px;padding:14px 16px;border-radius:10px;background:#f5f5f7;color:${COLORS.ink};white-space:pre-wrap">${esc(msg.message)}</div>`,
      `${sectionTitle('Nga')}
       <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:6px">
         ${detail('Emri', esc(msg.name))}
         ${detail('Email', `<a href="mailto:${esc(msg.email)}" style="color:${COLORS.ink}">${esc(msg.email)}</a>`)}
         ${detail('Telefoni', msg.phone ? `<a href="tel:${esc(msg.phone.replace(/[^\d+]/g, ''))}" style="color:${COLORS.ink}">${esc(msg.phone)}</a>` : '')}
       </table>
       <div style="margin-top:12px;color:${COLORS.muted};font-size:13px">Përgjigjuni këtij emaili për t’i shkruar direkt klientit.</div>`,
      button(adminMessagesUrl, 'Hap mesazhet në panel'),
    ],
    footer: 'Ky email u dërgua automatikisht nga formulari i kontaktit në faqen e Trisori Jewelry.',
  });

  const text = [
    `Mesazh i ri nga ${msg.name}`,
    `${when(msg.sentAt)} · ${reason}`,
    ...(msg.piece ? [`Për stolinë: ${msg.piece}`] : []),
    '',
    msg.message,
    '',
    `Emri: ${msg.name}`,
    `Email: ${msg.email}`,
    ...(msg.phone ? [`Telefoni: ${msg.phone}`] : []),
    '',
    'Përgjigjuni këtij emaili për t’i shkruar direkt klientit.',
    `Hap mesazhet në panel: ${adminMessagesUrl}`,
  ].join('\n');

  return { subject, html, text };
}
