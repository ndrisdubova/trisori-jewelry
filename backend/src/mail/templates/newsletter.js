import { env } from '../../config/env.js';
import { COLORS, button, esc, page } from './layout.js';

export const absoluteUrl = (url) => (url.startsWith('/') ? `${env.siteUrl}${url}` : url);

export const unsubscribeLinks = (token) => ({
  page: `${env.siteUrl}/unsubscribe?token=${token}`,
  oneClick: `${env.publicApiUrl}/newsletter/unsubscribe?token=${token}`,
});

const paragraphs = (message) =>
  message
    .trim()
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

const today = () =>
  new Date().toLocaleDateString('sq-AL', { timeZone: env.storeTimeZone, day: 'numeric', month: 'long', year: 'numeric' });

const WHY = {
  subscriber: 'Ju e morët këtë email sepse u regjistruat në buletinin e Trisori Jewelry.',
  customer: 'Ju e morët këtë email sepse keni një llogari në Trisori Jewelry.',
  other: 'Ju e morët këtë email nga Trisori Jewelry.',
};

export const reasonForAudience = (audience) =>
  audience === 'customers' ? 'customer' : audience === 'chosen' ? 'other' : 'subscriber';

export function newsletterEmail({ subject, message, buttonLabel, buttonUrl }, { token, reason = 'subscriber' }) {
  const why = WHY[reason] ?? WHY.other;
  const links = unsubscribeLinks(token);
  const link = buttonLabel && buttonUrl ? absoluteUrl(buttonUrl) : null;

  const html = page({
    subject,
    title: esc(subject),
    subtitle: esc(today()),
    blocks: [
      paragraphs(message)
        .map((p) => `<p style="margin:0 0 14px;color:${COLORS.ink}">${esc(p).replace(/\n/g, '<br>')}</p>`)
        .join(''),
      link ? `<div style="padding-bottom:12px">${button(link, esc(buttonLabel))}</div>` : null,
    ].filter(Boolean),
    footer: `${why}<br><a href="${esc(links.page)}" style="color:${COLORS.muted}">Çregjistrohuni</a>`,
  });

  const text = [
    subject,
    '',
    ...paragraphs(message).flatMap((p) => [p, '']),
    ...(link ? [`${buttonLabel}: ${link}`, ''] : []),
    '—',
    why,
    `Çregjistrohuni: ${links.page}`,
  ].join('\n');

  return {
    subject,
    html,
    text,
    headers: {
      'List-Unsubscribe': `<${links.oneClick}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
}
