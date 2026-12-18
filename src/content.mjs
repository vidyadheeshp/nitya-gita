// Loads every chapter file and gives each verse its day number and unlock time.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const config = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));

const DAY = 86_400_000;
const IST = 5.5 * 3_600_000;

export function loadVerses() {
  const dir = join(ROOT, 'content');
  const files = readdirSync(dir).filter((f) => /^chapter-\d\d\.json$/.test(f)).sort();
  const verses = [];
  for (const f of files) {
    const ch = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    for (const v of ch.verses) {
      const day = verses.length + 1;
      // Days are positions in this list, so a gap would silently shift every later date.
      const prev = verses.at(-1);
      const expected = prev && prev.chapter === ch.chapter ? prev.verse + 1 : 1;
      if (v.verse !== expected) throw new Error(`${f}: expected verse ${expected}, found ${v.verse}`);
      if (v.padas?.length !== 4) throw new Error(`${f} verse ${v.verse}: need 4 padas`);
      if (v.reviewed && !(v.meaning?.en && v.meaning?.kn)) throw new Error(`${f} verse ${v.verse}: marked reviewed but a meaning is missing`);
      const date = new Date(Date.parse(config.launchDate) + (day - 1) * DAY).toISOString().slice(0, 10);
      const unlockAt = Date.parse(date) + config.unlockHourIST * 3_600_000 - IST;
      const id = `${ch.chapter}-${v.verse}`;
      // A trailing hyphen on a pāda means the word continues into the next pāda: join the two without a space.
      const join = (a, b) => (a.endsWith('-') ? a.slice(0, -1) + b : `${a} ${b}`);
      const lines = [join(v.padas[0], v.padas[1]), join(v.padas[2], v.padas[3])];
      verses.push({ ...v, lines, chapter: ch.chapter, chapterName: ch.name, day, date, unlockAt, id });
    }
  }
  return verses;
}

/** Today's date in India, as YYYY-MM-DD. */
export const todayIST = (now = Date.now()) => new Date(now + IST).toISOString().slice(0, 10);

export const addDays = (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);

export const devDigits = (n) => String(n).replace(/\d/g, (d) => '०१२३४५६७८९'[d]);
export const verseNumber = (v) => `${devDigits(v.chapter)}.${devDigits(v.verse)}`;
