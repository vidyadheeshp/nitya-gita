// Ready-to-paste posts. Edit the wording here.
import { config } from './content.mjs';

export function messages(v) {
  const url = `${config.siteUrl}d/${v.id}/`;
  const shloka = `${v.padas[0]} ${v.padas[1]} ।\n${v.padas[2]} ${v.padas[3]} ॥`;
  const whatsapp = [
    `🪔 *${config.titleSa}* | Day ${v.day}`,
    `*ಅಧ್ಯಾಯ ${v.chapter}, ಶ್ಲೋಕ ${v.verse}* · Chapter ${v.chapter}, Shloka ${v.verse}`,
    '',
    shloka,
    '',
    'Read, understand and practise it in 5-10 minutes:',
    'ಓದಿ, ಅರ್ಥಮಾಡಿಕೊಂಡು, 5-10 ನಿಮಿಷ ಅಭ್ಯಾಸ ಮಾಡಿ:',
    url,
  ].join('\n');
  const x = `🪔 Bhagavad Gita ${v.chapter}.${v.verse}\n\n${shloka}\n\n${url}\n#BhagavadGita #Sanskrit`;
  const instagram = [
    `🪔 ${config.title} · Day ${v.day}`,
    `Chapter ${v.chapter}, Shloka ${v.verse} · ಅಧ್ಯಾಯ ${v.chapter}, ಶ್ಲೋಕ ${v.verse}`,
    '',
    shloka,
    '',
    v.meaning.en,
    '',
    v.meaning.kn,
    '',
    'Listen and practise: link in bio.',
    '#BhagavadGita #GitaJayanti #Sanskrit #Kannada #DailyShloka',
  ].join('\n');
  return { url, whatsapp, x, instagram };
}
