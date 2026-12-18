// Draws the PNG icons and the link-preview image from public/logo.svg using a headless Chrome or Edge.
//   node tools/make_icons.mjs
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));
const logo = 'data:image/svg+xml;base64,' + readFileSync(join(ROOT, 'public', 'logo.svg')).toString('base64');
const browser = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium']
  .find((p) => p && existsSync(p));
if (!browser) throw new Error('No Chrome or Edge found (set CHROME_PATH).');

const css = `html,body{margin:0}body{background:#2f3c8f;font-family:'Noto Serif Devanagari','Nirmala UI',serif;color:#fbf3df}`;
const jobs = [
  // Square icons: the circle fills the square on the brand colour, so phones can round the corners themselves.
  ...[[180, 'apple-touch-icon.png'], [192, 'icon-192.png'], [512, 'icon-512.png']].map(([s, file]) => ({
    file, w: s, h: s, html: `<style>${css}img{width:${s}px;height:${s}px;display:block}</style><img src="${logo}">`,
  })),
  { file: 'og-image.png', w: 1200, h: 630, html: `<style>${css}
body{background:#f1f2fa;color:#1b1f3b;display:flex;align-items:center;justify-content:center;height:630px;gap:56px}
img{width:380px;height:380px}.t{font-size:120px;font-weight:600;color:#2f3c8f;line-height:1.2}.s{font-size:38px;margin-top:10px;font-family:system-ui,sans-serif;color:#575d80}
</style><img src="${logo}"><div><div class="t">${config.titleSa}</div><div class="s">${config.title}</div><div class="s" style="font-size:30px">One Bhagavad Gita shloka a day</div></div>` },
];
const work = mkdtempSync(join(tmpdir(), 'gita-icons-'));
try {
  for (const j of jobs) {
    const page = join(work, j.file + '.html');
    writeFileSync(page, `<!doctype html><meta charset="utf-8">${j.html}`);
    execFileSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${join(work, 'p')}`,
      `--window-size=${j.w},${j.h}`, `--screenshot=${join(ROOT, 'public', j.file)}`, pathToFileURL(page).href], { stdio: 'ignore', timeout: 60_000 });
    console.log('wrote public/' + j.file);
  }
} finally { rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); }
