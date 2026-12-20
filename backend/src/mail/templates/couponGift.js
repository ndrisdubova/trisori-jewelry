// "A discount for you" email to a customer, in Albanian or English.
import { env } from '../../config/env.js';
import { COLORS, button, esc, page } from './layout.js';

// Euros as on the website: "1 250 €" in Albanian, "€1,250" in English (cents only when needed).
function euros(n, lang) {
  const decimals = Number.isInteger(n) ? 0 : 2;
  const [whole, cents] = Math.abs(n).toFixed(decimals).split('.');
  if (lang === 'sq') {
    return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}${cents ? `,${cents}` : ''}\u00a0€`;
  }
  return `€${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${cents ? `.${cents}` : ''}`;
}

const day = (date, lang) =>
  new Date(date).toLocaleDateString(lang === 'sq' ? 'sq-AL' : 'en-GB', {
    timeZone: env.storeTimeZone,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

const WORDS = {
  sq: {
    subject: (off) => `Një dhuratë për ju: ${off}`,
    title: 'Një dhuratë për ju',
    hello: 'Përshëndetje,',
    intro: 'Kemi një zbritje vetëm për ju. Përdoreni këtë kod në arkë:',
    percentOff: (v) => `${v}% zbritje`,
    amountOff: (v) => `${v} zbritje`,
    onOrder: 'për porosinë tuaj',
    over: (min) => `për porosi mbi ${min}`,
    until: (d) => `Vlen deri më ${d}.`,
    once: 'Mund të përdoret një herë.',
    personal: 'Ky kod është vetëm për llogarinë me këtë email.',
    button: 'Bli tani',
    hint: 'Butoni e vendos kodin vetë në arkë. Ose shkruajeni te “Kodi promocional”.',
    footer: 'Ky email ju u dërgua nga Trisori Jewelry.',
  },
  en: {
    subject: (off) => `A gift for you: ${off}`,
    title: 'A gift for you',
    hello: 'Hello,',
    intro: 'We have a discount just for you. Use this code at checkout:',
    percentOff: (v) => `${v}% off`,
    amountOff: (v) => `${v} off`,
    onOrder: 'your order',
    over: (min) => `orders over ${min}`,
    until: (d) => `Valid until ${d}.`,
    once: 'It can be used once.',
    personal: 'This code is only for the account with this email address.',
    button: 'Shop now',
    hint: 'The button adds the code at checkout for you. Or type it under “Promo code”.',
    footer: 'This email was sent to you by Trisori Jewelry.',
  },
};

// coupon: the saved Coupon; message: the admin's own words (optional).
export function couponGiftEmail(coupon, { lang = 'sq', message = '' } = {}) {
  const w = WORDS[lang] ?? WORDS.sq;
  const off = coupon.type === 'percent' ? w.percentOff(coupon.value) : w.amountOff(euros(coupon.value, lang));
  const scope = coupon.minSubtotal ? w.over(euros(coupon.minSubtotal, lang)) : w.onOrder;
  const headline = `${off} ${scope}`;
  const link = `${env.siteUrl}/collections?promo=${encodeURIComponent(coupon.code)}`;
  const terms = [
    coupon.expiresAt ? w.until(day(coupon.expiresAt, lang)) : '',
    coupon.oncePerCustomer ? w.once : '',
    coupon.customers.length ? w.personal : '',
  ].filter(Boolean);
  const subject = w.subject(off);

  const html = page({
    lang,
    subject,
    title: w.title,
    subtitle: esc(headline),
    blocks: [
      `${message ? `<div style="color:${COLORS.ink};white-space:pre-wrap">${esc(message)}</div>` : `<div style="color:${COLORS.ink}">${w.hello}</div>`}
       <div style="margin-top:12px;color:${COLORS.ink}">${w.intro}</div>
       <div style="margin-top:16px;padding:18px;border:2px dashed ${COLORS.gold};border-radius:12px;text-align:center">
         <div style="font-size:28px;font-weight:700;letter-spacing:0.12em;color:${COLORS.ink};font-family:Menlo,Consolas,monospace">${esc(coupon.code)}</div>
         <div style="margin-top:4px;color:${COLORS.gold};font-weight:600">${esc(headline)}</div>
       </div>
       ${terms.length ? `<div style="margin-top:12px;color:${COLORS.muted};font-size:13px">${terms.map(esc).join(' ')}</div>` : ''}`,
      `${button(link, w.button)}
       <div style="margin-top:10px;color:${COLORS.muted};font-size:13px">${w.hint}</div>`,
    ],
    footer: w.footer,
  });

  const text = [
    w.title,
    '',
    message || w.hello,
    '',
    w.intro,
    '',
    `    ${coupon.code}`,
    `    ${headline}`,
    '',
    ...terms,
    '',
    `${w.button}: ${link}`,
  ].join('\n');

  return { subject, html, text };
}
