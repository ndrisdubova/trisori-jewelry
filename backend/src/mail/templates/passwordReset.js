import { COLORS, button, esc, page } from './layout.js';

export function passwordResetEmail({ name, link, minutes }) {
  const subject = 'Ndryshoni fjalëkalimin tuaj';
  const hours = minutes % 60 === 0 ? minutes / 60 : null;
  const valid = hours === 1 ? '1 orë' : hours ? `${hours} orë` : `${minutes} minuta`;

  const html = page({
    subject,
    title: 'Ndryshoni fjalëkalimin',
    subtitle: 'Për llogarinë tuaj në Trisori Jewelry',
    blocks: [
      `<div style="color:${COLORS.ink}">Përshëndetje ${esc(name)},</div>
       <div style="margin-top:12px;color:${COLORS.ink}">Dikush kërkoi të ndryshojë fjalëkalimin e llogarisë suaj. Shtypni butonin më poshtë për të zgjedhur një fjalëkalim të ri.</div>`,
      `${button(link, 'Zgjidhni fjalëkalim të ri')}
       <div style="margin-top:12px;color:${COLORS.muted};font-size:13px">Lidhja vlen për ${valid} dhe mund të përdoret një herë.</div>
       <div style="margin-top:6px;color:${COLORS.muted};font-size:13px">Nëse butoni nuk hapet, kopjoni këtë adresë në shfletues:<br><a href="${esc(link)}" style="color:${COLORS.ink};word-break:break-all">${esc(link)}</a></div>`,
      `<div style="color:${COLORS.muted};font-size:13px">Nëse nuk e kërkuat ju, mos bëni asgjë: fjalëkalimi juaj mbetet i njëjtë.</div>`,
    ],
    footer: 'Ky email ju u dërgua nga Trisori Jewelry.',
  });

  const text = [
    'Ndryshoni fjalëkalimin',
    '',
    `Përshëndetje ${name},`,
    '',
    'Dikush kërkoi të ndryshojë fjalëkalimin e llogarisë suaj. Hapni këtë lidhje për të zgjedhur një fjalëkalim të ri:',
    '',
    link,
    '',
    `Lidhja vlen për ${valid} dhe mund të përdoret një herë.`,
    'Nëse nuk e kërkuat ju, mos bëni asgjë: fjalëkalimi juaj mbetet i njëjtë.',
  ].join('\n');

  return { subject, html, text };
}
