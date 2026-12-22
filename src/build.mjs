// Static site generator. No npm packages needed.
//   node src/build.mjs             public site in dist/ (reviewed verses up to a few days ahead)
//   node src/build.mjs --preview   everything, drafts included, in dist-preview/ to check on this computer
//   node src/build.mjs --review    the same, as dist/review/ for a reviewer to open online (run after the public build)
import { mkdirSync, writeFileSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, config, loadVerses, todayIST, addDays, verseNumber } from './content.mjs';
import { toIAST, toKannada } from './sanskrit.mjs';
import { messages } from './messages.mjs';
import { drawCards } from './cards.mjs';

const review = process.argv.includes('--review');
const preview = review || process.argv.includes('--preview');
const out = join(ROOT, review ? 'dist/review' : preview ? 'dist-preview' : 'dist');
const horizon = addDays(todayIST() < config.launchDate ? config.launchDate : todayIST(), config.daysAhead);
const all = loadVerses();
const verses = preview ? all : all.filter((v) => v.reviewed && v.date <= horizon);

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const both = (en, kn, tag = 'span') => `<${tag} lang="en">${esc(en)}</${tag}><${tag} lang="kn">${esc(kn)}</${tag}>`;
const sa = (s) => `<span lang="sa">${esc(s)}</span>`;
const longDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function page({ title, root, body, description, image, url, unlockAt, wide }) {
  const lock = !preview && unlockAt ? ` data-unlock="${unlockAt}"` : '';
  return `<!doctype html>
<html lang="en" data-lang="en" data-script="sa"${lock}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${review ? '<meta name="robots" content="noindex">' : ''}
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
${image ? `<meta property="og:image" content="${esc(image)}">\n<meta name="twitter:card" content="summary_large_image">` : ''}
<link rel="icon" type="image/svg+xml" href="${root}favicon.svg">
<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+Devanagari:wght@400;600&family=Noto+Serif+Kannada:wght@400;600&display=swap">
<link rel="stylesheet" href="${root}style.css">
<script src="${root}app.js" defer></script>
${preview ? '' : '<script data-goatcounter="https://nitya-gita.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>'}
</head>
<body${wide ? ' class="wide"' : ''}>
${preview ? `<p class="draft">${review ? 'Review copy, not for sharing: drafts are visible.' : 'Preview build: drafts are visible and nothing is locked.'}</p>` : ''}
<header>
  <a class="brand" href="${root}"><img class="logo" src="${root}logo.svg" alt="" width="36" height="36"><span lang="sa">${config.titleSa}</span></a>
  <div class="toggle" role="group" aria-label="Meaning language">
    <button data-set-lang="en">English</button><button data-set-lang="kn">ಕನ್ನಡ</button>
  </div>
</header>
<main>
${body}
</main>
<footer>
  <p>The chant is made by <a href="https://prathosh.in/vagbodhini/">Vāgbodhinī</a> and <a href="https://github.com/prathoshap/vagdhenu">Vāgdhenu</a>, by Prof. Prathosh A P, IISc Bengaluru.</p>
  <p>© ${esc(config.author)} · No login, no cookies · visits are counted anonymously (<a href="https://www.goatcounter.com/" target="_blank" rel="noopener">GoatCounter</a>) · <a href="${config.repoUrl}" target="_blank" rel="noopener">Open source</a>: code AGPL-3.0, meanings <a href="${config.repoUrl}/blob/main/content/LICENSE.md" target="_blank" rel="noopener">CC BY-SA 4.0</a></p>
</footer>
</body>
</html>
`;
}

function shlokaBlock(v) {
  const num = verseNumber(v);
  const lines = (f) => `<p>${esc(f(v.lines[0]))} ।<br>${esc(f(v.lines[1]))} ॥ ${num} ॥</p>`;
  const speaker = (f) => (v.speaker ? `<p class="speaker">${esc(f(v.speaker))}</p>` : '');
  return `<div class="shloka">
  <div data-script="sa" lang="sa">${speaker((s) => s)}${lines((s) => s)}</div>
  <div data-script="kn" lang="sa-Knda">${speaker(toKannada)}${lines(toKannada)}</div>
  <p class="iast" lang="sa-Latn">${esc(toIAST(v.lines[0]))} |<br>${esc(toIAST(v.lines[1]))} ||</p>
  <div class="toggle small" role="group" aria-label="Shloka script">
    <button data-set-script="sa">देवनागरी</button><button data-set-script="kn">ಕನ್ನಡ ಲಿಪಿ</button>
  </div>
</div>`;
}

function player(v, part, label) {
  const file = `audio/${v.id}/${part}.mp3`;
  if (!existsSync(join(ROOT, 'public', file))) return '';
  return `<button class="play" data-src="../../${file}">▶ ${label}</button>`;
}

function practice(v) {
  const rows = v.padas.map((p, i) => {
    const text = (f) => esc(f(p.replace(/-/g, '')));
    return `<li>
  <div class="pada"><span data-script="sa" lang="sa">${text((s) => s)}</span><span data-script="kn" lang="sa-Knda">${text(toKannada)}</span></div>
  ${player(v, `p${i + 1}`, `${i + 1}`)}
</li>`;
  }).join('\n');
  const uvaca = v.speaker ? player(v, 'speaker', esc(v.speaker)) : '';
  const full = player(v, 'full', both('Whole shloka', 'ಪೂರ್ಣ ಶ್ಲೋಕ'));
  const copy = esc(`${v.lines[0]} ।\n${v.lines[1]} ॥`);
  const plain = `${v.lines[0]} ।\n${v.lines[1]} ॥`;
  const open = `https://vagbodhini.prathosh.in/#text=${encodeURIComponent(plain)}`; // ignored today; ready if Vāgbodhinī reads it
  const steps = `<ol class="steps">
  <li><span>${both('Tap this button. It copies the shloka for you and opens Vāgbodhinī in a new tab.', 'ಈ ಗುಂಡಿ ಒತ್ತಿ. ಇದು ಶ್ಲೋಕವನ್ನು ತಾನಾಗಿ ನಕಲಿಸಿ Vāgbodhinī ಅನ್ನು ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯುತ್ತದೆ.')}</span>
    <a class="button" data-copy="${copy}" href="${esc(open)}" target="_blank" rel="noopener">${both('Copy and open Vāgbodhinī', 'ನಕಲಿಸಿ, Vāgbodhinī ತೆರೆಯಿರಿ')} ↗</a> <span class="copied" hidden>${both('✓ Copied', '✓ ನಕಲಿಸಲಾಗಿದೆ')}</span></li>
  <li><span>${both('In the new tab, tap the large box and paste. On a phone: press and hold inside the box, then choose Paste. On a computer: press Ctrl+V (Mac: ⌘V).', 'ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ದೊಡ್ಡ ಪೆಟ್ಟಿಗೆಯನ್ನು ಒತ್ತಿ ಅಂಟಿಸಿ. ಫೋನ್‌ನಲ್ಲಿ: ಪೆಟ್ಟಿಗೆಯೊಳಗೆ ಒತ್ತಿ ಹಿಡಿದು “Paste” ಆಯ್ಕೆಮಾಡಿ. ಕಂಪ್ಯೂಟರ್‌ನಲ್ಲಿ: Ctrl+V (Mac: ⌘V) ಒತ್ತಿ.')}</span></li>
  <li><span>${both('Press “Prepare & generate”.', '“Prepare & generate” ಒತ್ತಿ.')}</span></li>
  <li><span>${both('Press “▶ reference” to hear the chant, then chant along with it.', '“▶ reference” ಒತ್ತಿ ಪಠಣ ಕೇಳಿ; ಅದರೊಂದಿಗೆ ನೀವೂ ಪಠಿಸಿ.')}</span></li>
</ol>
<p class="hint">${both('Nothing pasted? Tap the button again, or ', 'ಏನೂ ಅಂಟಿಕೊಳ್ಳಲಿಲ್ಲವೇ? ಗುಂಡಿಯನ್ನು ಮತ್ತೆ ಒತ್ತಿ, ಅಥವಾ ')}<button class="link" data-copy="${copy}">${both('copy the shloka again', 'ಶ್ಲೋಕವನ್ನು ಮತ್ತೆ ನಕಲಿಸಿ')}</button>. ${both('Use headphones in a quiet place, and keep the “Śloka (chant)” mode selected. Vāgbodhinī is a separate site; it stores recordings only if you agree to share them.', 'ಹೆಡ್‌ಫೋನ್ ಬಳಸಿ, ಶಾಂತ ಸ್ಥಳದಲ್ಲಿ; “Śloka (chant)” ಆಯ್ಕೆಯನ್ನು ಹಾಗೆಯೇ ಇಡಿ. Vāgbodhinī ಬೇರೆ ಜಾಲತಾಣ; ನೀವು ಒಪ್ಪಿದರೆ ಮಾತ್ರ ಅದು ಧ್ವನಿಮುದ್ರಣಗಳನ್ನು ಸಂಗ್ರಹಿಸುತ್ತದೆ.')}</p>`;
  return `<section>
<h2>${both('Listen and chant', 'ಕೇಳಿ, ಪಠಿಸಿ')}</h2>
${full ? `<div class="controls">${uvaca}${full}
  <label><input type="checkbox" id="slow"> ${both('Slow', 'ನಿಧಾನ')}</label>
</div>` : `<div class="listen">${steps}</div>`}
<h3>${both('Say it a line at a time', 'ಒಂದೊಂದು ಪಾದವಾಗಿ ಹೇಳಿ')}</h3>
<ol class="padas">
${rows}
</ol>
${full ? `<div class="controls record">
  <button id="rec">● ${both('Record yourself', 'ನಿಮ್ಮ ಧ್ವನಿ ಮುದ್ರಿಸಿ')}</button>
  <audio id="mine" controls hidden></audio>
</div>
<p class="hint">${both('Your recording stays on this device. It is not uploaded.', 'ನಿಮ್ಮ ಧ್ವನಿಮುದ್ರಣ ಈ ಸಾಧನದಲ್ಲೇ ಇರುತ್ತದೆ; ಎಲ್ಲಿಗೂ ಕಳುಹಿಸುವುದಿಲ್ಲ.')}</p>
<p class="hint"><button class="link" data-copy="${copy}">${both('Copy the shloka', 'ಶ್ಲೋಕ ನಕಲಿಸಿ')}</button> ${both('and paste it into', 'ಮತ್ತು ಇಲ್ಲಿ ಅಂಟಿಸಿ:')} <a href="https://vagbodhini.prathosh.in/" target="_blank" rel="noopener">Vāgbodhinī</a> ${both('for syllable-by-syllable feedback on your chanting.', 'ನಿಮ್ಮ ಪಠಣಕ್ಕೆ ಅಕ್ಷರವಾರು ಪ್ರತಿಕ್ರಿಯೆ ಪಡೆಯಿರಿ.')}</p>` : ''}
</section>`;
}

// Reviewer feedback goes by WhatsApp; the sender picks the contact, so no phone number is stored here.
function feedback(v) {
  const send = (label, message) => `<a class="button" href="https://wa.me/?text=${encodeURIComponent(`Nitya Gita ${v.chapter}.${v.verse}: ${message}`)}" target="_blank" rel="noopener">${label}</a>`;
  return `<section>
<h2>Reviewer: is this shloka right?</h2>
<div class="controls">${send('Looks right ✓', 'checked, it is right.')} ${send('Send a correction', 'correction needed in (text, English or Kannada meaning):\n')}</div>
</section>`;
}

// Back and forward between the shlokas that are built; app.js hides the next one until its 6 AM.
function verseNav(v) {
  const i = verses.findIndex((x) => x.id === v.id);
  const link = (x, dir) => {
    if (!x) return '<span></span>';
    const label = `${x.chapter}.${x.verse}`;
    const at = dir === 'next' ? ` data-at="${preview ? 0 : x.unlockAt}"` : '';
    return `<a class="button ghost" href="../${x.id}/"${at}>${dir === 'prev' ? '← ' : ''}${label}${dir === 'next' ? ' →' : ''}</a>`;
  };
  return `<nav class="chnav versenav" aria-label="Other shlokas">${link(verses[i - 1], 'prev')}<a class="button ghost" href="../../chapter/${v.chapter}/">${both('All shlokas', 'ಎಲ್ಲ ಶ್ಲೋಕಗಳು')}</a>${link(verses[i + 1], 'next')}</nav>`;
}

function versePage(v) {
  const card = `${config.siteUrl}cards/${v.id}-wide.png`;
  const body = `${!v.reviewed ? '<p class="draft">Draft: not yet reviewed.</p>' : ''}
<div id="locked" hidden><p>${both(`This shloka opens at 6:00 AM IST on ${longDate(v.date)}.`, `ಈ ಶ್ಲೋಕ ${longDate(v.date)} ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ (IST) ತೆರೆಯುತ್ತದೆ.`)}</p></div>
<article>
${verseNav(v)}
<p class="meta">${both(`Day ${v.day} · Chapter ${v.chapter}, Shloka ${v.verse}`, `ದಿನ ${v.day} · ಅಧ್ಯಾಯ ${v.chapter}, ಶ್ಲೋಕ ${v.verse}`)} · ${longDate(v.date)}</p>
<h1>${sa(v.chapterName.sa)}</h1>
${shlokaBlock(v)}
<section>
<h2>${both('Meaning', 'ತಾತ್ಪರ್ಯ')}</h2>
${v.meaning.en && v.meaning.kn ? `<p class="meaning">${both(v.meaning.en, v.meaning.kn)}</p>` : '<p class="draft">Meaning not written yet.</p>'}
</section>
${practice(v)}
${preview ? feedback(v) : ''}
${verseNav(v)}
</article>`;
  return page({
    title: `Bhagavad Gita ${v.chapter}.${v.verse} · ${config.title}`,
    description: v.meaning.en,
    url: messages(v).url,
    image: card,
    unlockAt: v.unlockAt,
    root: '../../',
    body,
  });
}

// Chapters and their shlokas, from every verse (not only the ones built), so the grids are always complete.
const chapterInfo = [...new Set(all.map((v) => v.chapter))].map((c) => {
  const vs = all.filter((v) => v.chapter === c);
  return { c, vs, name: vs[0].chapterName, first: vs[0].date, last: vs.at(-1).date };
});
const shortDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const builtIds = new Set(verses.map((v) => v.id));
const state = (v) => (review ? (v.reviewed ? 'approved' : v.meaning.en && v.meaning.kn ? 'pending' : 'empty') : 'open');

function chapterCard({ c, vs, name, first, last }) {
  const total = vs.length;
  const ats = vs.filter((v) => builtIds.has(v.id)).map((v) => (preview ? 0 : v.unlockAt));
  const approved = vs.filter((v) => v.reviewed).length;
  const written = vs.filter((v) => v.meaning.en && v.meaning.kn).length;
  const meta = review
    ? `<span>${approved}/${total} approved</span><span>${written}/${total} written</span>`
    : `<span>${both(`${total} shlokas`, `${total} ಶ್ಲೋಕಗಳು`)}</span><span>${shortDate(first)}</span>`;
  const pct = review ? Math.round((approved / total) * 100) : 0;
  return `<a class="ch" href="chapter/${c}/" data-ats="${ats.join(',')}" data-total="${total}" style="--pct:${pct}%">
  <span class="badge">${c}</span>
  <span class="chname" lang="sa">${esc(name.sa)}</span>
  <span class="chen">${both(name.en, name.kn)}</span>
  <span class="chmeta">${meta}</span>
  <span class="bar"><i></i></span>
</a>`;
}

// The one saying of Krishna in the banner. Its Sanskrit must occur in the verse it cites.
const QUOTE = (() => {
  const id = '2-47', sa = 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन';
  const en = 'You have the right to action alone, never to its fruits.';
  const kn = 'ನಿನಗೆ ಕರ್ಮದಲ್ಲಿ ಮಾತ್ರ ಅಧಿಕಾರ, ಫಲಗಳಲ್ಲಿ ಎಂದಿಗೂ ಇಲ್ಲ.';
  const v = all.find((x) => x.id === id);
  if (!v || !`${v.lines[0]} ${v.lines[1]}`.includes(sa)) throw new Error(`Banner quote not found in verse ${id}`);
  return { ref: `${v.chapter}.${v.verse}`, chapter: v.chapter, sa, en, kn };
})();
const quoteBlock = () => `<blockquote class="quote">
<p class="qsa" lang="sa">${esc(QUOTE.sa)}</p>
<p class="qtr">${both(QUOTE.en, QUOTE.kn)}</p>
<cite><a href="chapter/${QUOTE.chapter}/">— Bhagavad Gita ${QUOTE.ref}</a></cite>
</blockquote>`;

function homePage() {
  const list = JSON.stringify(verses.map((v) => [v.id, preview ? 0 : v.unlockAt]));
  const hero = review
    ? `<section class="hero"><h1>Review copy</h1><p>Open a chapter, then each shloka marked <b>to review</b>. Check the Sanskrit text and both meanings, then use the buttons at the bottom of the page.</p>
<p class="legend"><span class="tile approved">✓</span> approved <span class="tile pending">·</span> to review <span class="tile empty">·</span> meaning not written</p></section>`
    : `<section class="hero withart"><div class="herotext">
<h1>${both('One shloka a day', 'ದಿನಕ್ಕೊಂದು ಶ್ಲೋಕ')}</h1>
<p>${both('Listen, understand and practise one shloka of the Bhagavad Gita in 5 to 10 minutes. A new one opens at 6 AM IST.', 'ಭಗವದ್ಗೀತೆಯ ಒಂದು ಶ್ಲೋಕವನ್ನು 5 ರಿಂದ 10 ನಿಮಿಷಗಳಲ್ಲಿ ಕೇಳಿ, ಅರ್ಥಮಾಡಿಕೊಂಡು, ಅಭ್ಯಾಸ ಮಾಡಿ. ಪ್ರತಿದಿನ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ (IST) ಹೊಸ ಶ್ಲೋಕ.')}</p>
<p><a id="today" class="button gold" hidden href="#" data-list='${list}'>${both("Open today's shloka", 'ಇಂದಿನ ಶ್ಲೋಕ ತೆರೆಯಿರಿ')}</a></p>
<p><a class="button ghost" href="nitya-gita-6am.ics" download>🔔 ${both('Add a daily 6 AM reminder', 'ಪ್ರತಿದಿನ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಯ ಜ್ಞಾಪನೆ ಸೇರಿಸಿ')}</a></p>
<p id="soon" class="soonnote">${both(`The first shloka opens on ${longDate(config.launchDate)}, Gita Jayanti.`, `ಮೊದಲ ಶ್ಲೋಕ ${longDate(config.launchDate)}, ಗೀತಾ ಜಯಂತಿಯಂದು ತೆರೆಯುತ್ತದೆ.`)}</p>
${quoteBlock()}</div>
<figure class="heroart"><img src="krishna.jpg" alt="Sri Krishna playing the flute, an oleograph print" width="480" height="640" fetchpriority="high"></figure></section>`;
  return page({
    title: `${config.title}: one shloka a day`,
    description: 'One Bhagavad Gita shloka each day: listen, understand and practise. No login.',
    url: config.siteUrl,
    image: `${config.siteUrl}og-image.png`,
    root: '',
    wide: true,
    body: `${hero}
<h2 class="sectionhead">${both('The 18 chapters', 'ಹದಿನೆಂಟು ಅಧ್ಯಾಯಗಳು')}</h2>
<div class="chapters">
${chapterInfo.map(chapterCard).join('\n')}
</div>
${review || preview ? '' : '<p id="visits" class="credit" hidden data-min="100"></p>'}
${review ? '' : `<p class="credit">Image: Sri Venugopala Krishna, oleograph print by the Ravi Varma Press, c. 1930s. Listed as public domain on <a href="https://commons.wikimedia.org/wiki/File:VenugopalKrishna-CGRamanujam-RaviVarmaPressOleographPrint-IndianPainting_976d929e-9cb4-472a-94a2-9dfd59cff9b2_(1).jpg" target="_blank" rel="noopener">Wikimedia Commons</a>.</p>`}`,
  });
}

function chapterPage({ c, vs, name, first, last }, prev, next) {
  const tiles = vs.map((v) => {
    const label = `${v.chapter}.${v.verse} · ${shortDate(v.date)}`;
    if (!builtIds.has(v.id)) return `<span class="tile soon" title="${label}">${v.verse}</span>`;
    return `<a class="tile ${state(v)}" href="../../d/${v.id}/" data-at="${preview ? 0 : v.unlockAt}" title="${label}">${v.verse}</a>`;
  }).join('\n');
  const nav = (ch, dir) => (ch ? `<a class="button ghost" href="../${ch.c}/">${dir === 'prev' ? '← ' : ''}${both(`Chapter ${ch.c}`, `ಅಧ್ಯಾಯ ${ch.c}`)}${dir === 'next' ? ' →' : ''}</a>` : '<span></span>');
  return page({
    title: `Chapter ${c}, ${name.en} · ${config.title}`,
    description: `Bhagavad Gita chapter ${c}: ${name.en}. ${vs.length} shlokas, one a day.`,
    url: `${config.siteUrl}chapter/${c}/`,
    root: '../../',
    wide: true,
    body: `<p class="crumbs"><a href="../../">← ${both('All chapters', 'ಎಲ್ಲ ಅಧ್ಯಾಯಗಳು')}</a></p>
<div class="chhead"><span class="badge big">${c}</span><div>
<h1 lang="sa">${esc(name.sa)}</h1>
<p class="chen">${both(name.en, name.kn)}</p>
<p class="chmeta">${both(`${vs.length} shlokas`, `${vs.length} ಶ್ಲೋಕಗಳು`)} · ${shortDate(first)} – ${shortDate(last)}</p></div></div>
${review ? '<p class="legend"><span class="tile approved">✓</span> approved <span class="tile pending">·</span> to review <span class="tile empty">·</span> meaning not written</p>' : ''}
<div class="tiles">
${tiles}
</div>
<nav class="chnav">${nav(prev, 'prev')}${nav(next, 'next')}</nav>`,
  });
}

// A fixed address for bios: /today/ forwards to the newest open shloka.
const todayPage = () => page({
  title: `Today's shloka · ${config.title}`, description: "Today's Bhagavad Gita shloka.", url: `${config.siteUrl}today/`, root: '../',
  body: `<p id="forward" data-list='${JSON.stringify(verses.map((v) => [v.id, preview ? 0 : v.unlockAt]))}'><a href="../">${both('Go to the home page', 'ಮುಖಪುಟಕ್ಕೆ ಹೋಗಿ')}</a></p>`,
});

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
if (existsSync(join(ROOT, 'public'))) cpSync(join(ROOT, 'public'), out, { recursive: true });
cpSync(join(ROOT, 'src', 'style.css'), join(out, 'style.css'));
cpSync(join(ROOT, 'src', 'app.js'), join(out, 'app.js'));
const write = (path, text) => { mkdirSync(join(out, path, '..'), { recursive: true }); writeFileSync(join(out, path), text); };
for (const v of verses) write(`d/${v.id}/index.html`, versePage(v));
write('index.html', homePage());
chapterInfo.forEach((ch, i) => write(`chapter/${ch.c}/index.html`, chapterPage(ch, chapterInfo[i - 1], chapterInfo[i + 1])));
write('today/index.html', todayPage());
// A repeating 6 AM IST calendar event, one per shloka day, for readers to add to their own calendar.
const ymd = config.launchDate.replaceAll('-', '');
write('nitya-gita-6am.ics', [
  'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nitya Gita//EN', 'CALSCALE:GREGORIAN',
  'BEGIN:VTIMEZONE', 'TZID:Asia/Kolkata', 'BEGIN:STANDARD', 'DTSTART:19450101T000000', 'TZOFFSETFROM:+0530', 'TZOFFSETTO:+0530', 'TZNAME:IST', 'END:STANDARD', 'END:VTIMEZONE',
  'BEGIN:VEVENT', 'UID:daily-6am@nitya-gita', `DTSTAMP:${ymd}T000000Z`,
  `DTSTART;TZID=Asia/Kolkata:${ymd}T060000`, `DTEND;TZID=Asia/Kolkata:${ymd}T061500`,
  `RRULE:FREQ=DAILY;COUNT=${all.length}`,
  `SUMMARY:${config.title}: today's shloka`,
  `DESCRIPTION:One Bhagavad Gita shloka, 5 to 10 minutes. Open ${config.siteUrl}today/`,
  `URL:${config.siteUrl}today/`,
  'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${config.title}: today's shloka`, 'TRIGGER:PT0M', 'END:VALARM',
  'END:VEVENT', 'END:VCALENDAR', '',
].join('\r\n'));
// The feed the morning-email script reads (docs/apps-script/daily-post-email.gs).
const readyRun = (() => { let i = 0; while (all[i]?.reviewed) i++; return i; })(); // leading run of approved shlokas
write('daily-posts.json', JSON.stringify({
  siteUrl: config.siteUrl,
  launchDate: config.launchDate,
  readyCount: readyRun,
  readyThrough: readyRun ? all[readyRun - 1].date : null,
  posts: verses.map((v) => ({
    day: v.day, date: v.date, id: v.id, chapter: v.chapter, verse: v.verse, reviewed: v.reviewed,
    meaning: v.meaning, ...messages(v),
    cards: [`${config.siteUrl}cards/${v.id}-tall.png`, `${config.siteUrl}cards/${v.id}-wide.png`],
  })),
}, null, 2));
for (const v of verses) write(`posts/${v.id}.txt`, Object.entries(messages(v)).map(([k, t]) => `--- ${k} ---\n${t}`).join('\n\n') + '\n');
if (!process.argv.includes('--no-cards')) await drawCards(verses, out);

console.log(`${verses.length} of ${all.length} verses built into ${out}`);
const waiting = all.filter((v) => !v.reviewed && v.date <= horizon);
if (!preview && waiting.length) console.warn(`WARNING: due but not reviewed, so left out: ${waiting.map((v) => v.id).join(', ')}`);
