// Draws the share pictures with a headless Chrome or Edge: tall (WhatsApp, Instagram) and wide (link preview, X).
import { writeFileSync, readFileSync, mkdirSync, existsSync, rmSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { config, verseNumber, devDigits, ROOT } from './content.mjs';

const BROWSERS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

const LOGO = 'data:image/svg+xml;base64,' + readFileSync(join(ROOT, 'public', 'logo.svg')).toString('base64');
const SIZES = { tall: [1080, 1350], wide: [1200, 630] };

function cardHtml(v, kind) {
  const [w, h] = SIZES[kind];
  const tall = kind === 'tall';
  return `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}
body{background:#f1f2fa;color:#1b1f3b;font-family:'Noto Serif Devanagari','Noto Serif Kannada','Nirmala UI',serif;text-align:center}
.frame{box-sizing:border-box;position:absolute;inset:28px;border:4px double #d4a02c;border-radius:18px;display:flex;flex-direction:column;justify-content:space-evenly;align-items:center;padding:20px}
.title{display:flex;align-items:center;gap:22px;font-size:${tall ? 62 : 40}px;color:#2f3c8f;font-weight:600}.title img{width:${tall ? 120 : 64}px;height:${tall ? 120 : 64}px}
.num{font-size:${tall ? 150 : 90}px;font-weight:600;line-height:1.1}
.label{font-size:${tall ? 40 : 28}px}
.shloka{font-size:${tall ? 46 : 36}px;line-height:1.9;font-weight:600}
.foot{font-size:${tall ? 30 : 22}px;color:#575d80}
</style><div class="frame">
<div class="title"><img src="${LOGO}">${config.titleSa}</div>
<div><div class="num">${verseNumber(v)}</div><div class="label">अध्यायः ${devDigits(v.chapter)} · श्लोकः ${devDigits(v.verse)}<br>Chapter ${v.chapter} · Shloka ${v.verse}</div></div>
<div class="shloka">${v.lines[0]} ।<br>${v.lines[1]} ॥</div>
<div class="foot">Day ${v.day} · Read, listen and practise in 5–10 minutes</div>
</div>`;
}

export async function drawCards(verses, out) {
  const browser = BROWSERS.find((p) => p && existsSync(p));
  if (!browser) return console.warn('No Chrome or Edge found: share cards skipped.');
  mkdirSync(join(out, 'cards'), { recursive: true });
  const work = mkdtempSync(join(tmpdir(), 'gita-cards-'));
  try {
    for (const v of verses) {
      for (const [kind, [w, h]] of Object.entries(SIZES)) {
        const html = join(work, `${v.id}-${kind}.html`);
        const png = join(out, 'cards', `${v.id}-${kind}.png`);
        writeFileSync(html, cardHtml(v, kind));
        execFileSync(browser, [
          '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
          `--user-data-dir=${join(work, 'profile')}`, `--window-size=${w},${h}`, `--screenshot=${png}`,
          pathToFileURL(html).href,
        ], { stdio: 'ignore', timeout: 60_000 });
        if (!existsSync(png)) throw new Error(`card not drawn: ${png}`);
      }
    }
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  }
}
