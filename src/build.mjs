// Static site generator. No npm packages needed.
//   node src/build.mjs             public site in dist/ (reviewed verses up to a few days ahead)
//   node src/build.mjs --preview   everything, drafts included, in dist-preview/ to check on this computer
//   node src/build.mjs --review    the same, as dist/review/ for a reviewer to open online (run after the public build)
import { mkdirSync, writeFileSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, config, loadVerses, todayIST, addDays, verseNumber } from './content.mjs';
import { toIAST, toKannada, syllables } from './sanskrit.mjs';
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

function page({ title, root, body, description, image, url, unlockAt }) {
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
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+Devanagari:wght@400;600&family=Noto+Serif+Kannada:wght@400;600&display=swap">
<link rel="stylesheet" href="${root}style.css">
<script src="${root}app.js" defer></script>
</head>
<body>
${preview ? `<p class="draft">${review ? 'Review copy, not for sharing: drafts are visible.' : 'Preview build: drafts are visible and nothing is locked.'}</p>` : ''}
<header>
  <a class="brand" href="${root}"><span lang="sa">${config.titleSa}</span></a>
  <div class="toggle" role="group" aria-label="Meaning language">
    <button data-set-lang="en">English</button><button data-set-lang="kn">ಕನ್ನಡ</button>
  </div>
</header>
<main>
${body}
</main>
<footer>
  <p>Chant audio is synthesised with <a href="https://github.com/prathoshap/vagdhenu">Vāgdhenu</a> by Prof. Prathosh A P, IISc Bengaluru.</p>
  <p>© ${esc(config.author)} · No login, no tracking.</p>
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
    const marks = (f) => syllables(p).map((s) => `<span class="${s.guru ? 'guru' : 'laghu'}">${esc(f(s.text))}</span>`).join('');
    return `<li>
  <div class="pada"><span data-script="sa">${marks((s) => s)}</span><span data-script="kn">${marks(toKannada)}</span></div>
  ${player(v, `p${i + 1}`, `${i + 1}`)}
</li>`;
  }).join('\n');
  const uvaca = v.speaker ? player(v, 'speaker', esc(v.speaker)) : '';
  const full = player(v, 'full', both('Whole shloka', 'ಪೂರ್ಣ ಶ್ಲೋಕ'));
  return `<section>
<h2>${both('Listen and repeat', 'ಕೇಳಿ, ಪುನರಾವರ್ತಿಸಿ')}</h2>
${full ? `<div class="controls">${uvaca}${full}
  <label><input type="checkbox" id="slow"> ${both('Slow', 'ನಿಧಾನ')}</label>
</div>` : `<div class="listen">
  <p>${both('Hear this shloka chanted: copy it, open Vāgbodhinī, paste it there and press the chant button.', 'ಈ ಶ್ಲೋಕದ ಪಠಣ ಕೇಳಲು: ಶ್ಲೋಕ ನಕಲಿಸಿ, Vāgbodhinī ತೆರೆದು ಅಲ್ಲಿ ಅಂಟಿಸಿ, ಪಠಣ ಗುಂಡಿ ಒತ್ತಿ.')}</p>
  <div class="controls"><button data-copy="${esc(`${v.lines[0]} ।\n${v.lines[1]} ॥`)}">${both('Copy the shloka', 'ಶ್ಲೋಕ ನಕಲಿಸಿ')}</button>
  <a class="button" href="https://vagbodhini.prathosh.in/" target="_blank" rel="noopener">${both('Open Vāgbodhinī', 'Vāgbodhinī ತೆರೆಯಿರಿ')} ↗</a></div>
</div>`}
<ol class="padas">
${rows}
</ol>
<p class="hint">${both('Underlined syllables are long (guru): hold them for two beats.', 'ಅಡಿಗೆರೆ ಇರುವ ಅಕ್ಷರಗಳು ಗುರು: ಅವುಗಳನ್ನು ಎರಡು ಮಾತ್ರೆಗಳಷ್ಟು ಎಳೆಯಿರಿ.')}</p>
<ul class="tips">
${v.tips.map((t) => `<li><b>${sa(t.sa)}</b> ${both(t.en, t.kn)}</li>`).join('\n')}
</ul>
<div class="controls record">
  <button id="rec">● ${both('Record yourself', 'ನಿಮ್ಮ ಧ್ವನಿ ಮುದ್ರಿಸಿ')}</button>
  <audio id="mine" controls hidden></audio>
</div>
<p class="hint">${both('Your recording stays on this device. It is not uploaded.', 'ನಿಮ್ಮ ಧ್ವನಿಮುದ್ರಣ ಈ ಸಾಧನದಲ್ಲೇ ಇರುತ್ತದೆ; ಎಲ್ಲಿಗೂ ಕಳುಹಿಸುವುದಿಲ್ಲ.')}</p>
<p class="hint"><button class="link" data-copy="${esc(`${v.lines[0]} ।\n${v.lines[1]} ॥`)}">${both('Copy the shloka', 'ಶ್ಲೋಕ ನಕಲಿಸಿ')}</button>
 ${both('and get syllable-by-syllable feedback on', 'ಮತ್ತು ಅಕ್ಷರವಾರು ಪ್ರತಿಕ್ರಿಯೆ ಪಡೆಯಿರಿ:')} <a href="https://prathosh.in/vagbodhini/" target="_blank" rel="noopener">Vāgbodhinī</a>.
 ${both('That is a separate site which stores recordings you consent to share.', 'ಅದು ಬೇರೆ ಜಾಲತಾಣ; ನೀವು ಒಪ್ಪಿದ ಧ್ವನಿಮುದ್ರಣಗಳನ್ನು ಅದು ಸಂಗ್ರಹಿಸುತ್ತದೆ.')}</p>
</section>`;
}

// Reviewer feedback goes by WhatsApp; the sender picks the contact, so no phone number is stored here.
function feedback(v) {
  const send = (label, message) => `<a class="button" href="https://wa.me/?text=${encodeURIComponent(`Nitya Gita ${v.chapter}.${v.verse}: ${message}`)}" target="_blank" rel="noopener">${label}</a>`;
  return `<section>
<h2>Reviewer: is this shloka right?</h2>
<div class="controls">${send('Looks right ✓', 'checked, it is right.')} ${send('Send a correction', 'correction needed in (section and language):\n')}</div>
</section>`;
}

function versePage(v) {
  const card = `${config.siteUrl}cards/${v.id}-wide.png`;
  const body = `${!v.reviewed ? '<p class="draft">Draft: not yet reviewed.</p>' : ''}
<div id="locked" hidden><p>${both(`This shloka opens at 6:00 AM IST on ${longDate(v.date)}.`, `ಈ ಶ್ಲೋಕ ${longDate(v.date)} ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ (IST) ತೆರೆಯುತ್ತದೆ.`)}</p></div>
<article>
<p class="meta">${both(`Day ${v.day} · Chapter ${v.chapter}, Shloka ${v.verse}`, `ದಿನ ${v.day} · ಅಧ್ಯಾಯ ${v.chapter}, ಶ್ಲೋಕ ${v.verse}`)} · ${longDate(v.date)}</p>
<h1>${sa(v.chapterName.sa)}</h1>
<p>${both(v.intro.en, v.intro.kn)}</p>
${shlokaBlock(v)}
${practice(v)}
<section>
<h2>${both('Padaccheda: the words, separated', 'ಪದಚ್ಛೇದ')}</h2>
<p class="skt" lang="sa">${esc(v.padaccheda)}</p>
<h3>${both('Sandhi', 'ಸಂಧಿ')}</h3>
<dl>
${v.sandhi.map((s) => `<dt lang="sa">${esc(s.joined)} = ${esc(s.split)}</dt><dd>${both(s.name.en, s.name.kn)}</dd>`).join('\n')}
</dl>
<h3>${both('Samasa vigraha: compounds explained', 'ಸಮಾಸ ವಿಗ್ರಹ')}</h3>
<dl>
${v.samasa.map((s) => `<dt lang="sa">${esc(s.word)} = ${esc(s.vigraha)}</dt><dd>${both(s.type.en, s.type.kn)}</dd>`).join('\n')}
</dl>
</section>
<section>
<h2>${both('Anvaya: the words in prose order', 'ಅನ್ವಯ')}</h2>
<p class="skt" lang="sa">${esc(v.anvaya)}</p>
<h2>${both('Word by word', 'ಪ್ರತಿಪದಾರ್ಥ')}</h2>
<table>
${v.words.map((w) => `<tr><th lang="sa">${esc(w.sa)}</th><td>${both(w.en, w.kn)}</td></tr>`).join('\n')}
</table>
<h2>${both('Meaning', 'ತಾತ್ಪರ್ಯ')}</h2>
<p>${both(v.meaning.en, v.meaning.kn)}</p>
<h2>${both('Carry this with you today', 'ಇಂದಿನ ಚಿಂತನೆ')}</h2>
<p class="thought">${both(v.thought.en, v.thought.kn)}</p>
</section>
${preview ? feedback(v) : ''}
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

function homePage() {
  // Reviewers read in order; visitors see the newest first.
  const items = (review ? verses : [...verses].reverse()).map((v) =>
    `<li data-at="${preview ? 0 : v.unlockAt}"><a href="d/${v.id}/"><b>${v.chapter}.${v.verse}</b> <span lang="sa">${esc(v.lines[0])}</span></a><small>${longDate(v.date)}${review ? (v.reviewed ? ' · ✓ approved' : ' · to review') : ''}</small></li>`).join('\n');
  return page({
    title: `${config.title}: one shloka a day`,
    description: 'One Bhagavad Gita shloka each day: listen, understand and practise. No login.',
    url: config.siteUrl,
    image: verses.length ? `${config.siteUrl}cards/${verses[0].id}-wide.png` : '',
    root: '',
    body: `<h1>${both('One shloka a day', 'ದಿನಕ್ಕೊಂದು ಶ್ಲೋಕ')}</h1>
<p>${both('Listen, understand and practise one shloka of the Bhagavad Gita in 5 to 10 minutes. A new one opens at 6 AM IST.', 'ಭಗವದ್ಗೀತೆಯ ಒಂದು ಶ್ಲೋಕವನ್ನು 5 ರಿಂದ 10 ನಿಮಿಷಗಳಲ್ಲಿ ಕೇಳಿ, ಅರ್ಥಮಾಡಿಕೊಂಡು, ಅಭ್ಯಾಸ ಮಾಡಿ. ಪ್ರತಿದಿನ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ (IST) ಹೊಸ ಶ್ಲೋಕ.')}</p>
${review ? '<p>Open each shloka marked "to review", read it in English and in ಕನ್ನಡ, then use the buttons at the bottom of the page.</p>' : `<p><a id="today" class="button" hidden href="#">${both("Open today's shloka", 'ಇಂದಿನ ಶ್ಲೋಕ ತೆರೆಯಿರಿ')}</a></p>
<p id="soon">${both(`The first shloka opens on ${longDate(config.launchDate)}, Gita Jayanti.`, `ಮೊದಲ ಶ್ಲೋಕ ${longDate(config.launchDate)}, ಗೀತಾ ಜಯಂತಿಯಂದು ತೆರೆಯುತ್ತದೆ.`)}</p>`}
<ul class="archive">
${items}
</ul>`,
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
write('today/index.html', todayPage());
write('daily-posts.json', JSON.stringify(verses.map((v) => ({ day: v.day, date: v.date, id: v.id, ...messages(v), card: `${config.siteUrl}cards/${v.id}-tall.png` })), null, 2));
for (const v of verses) write(`posts/${v.id}.txt`, Object.entries(messages(v)).map(([k, t]) => `--- ${k} ---\n${t}`).join('\n\n') + '\n');
if (!process.argv.includes('--no-cards')) await drawCards(verses, out);

console.log(`${verses.length} of ${all.length} verses built into ${out}`);
const waiting = all.filter((v) => !v.reviewed && v.date <= horizon);
if (!preview && waiting.length) console.warn(`WARNING: due but not reviewed, so left out: ${waiting.map((v) => v.id).join(', ')}`);
