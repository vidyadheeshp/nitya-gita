// Merges drafted meanings into a chapter file.  node tools/merge_meanings.mjs <file.json> [--force]
// file.json: { "chapter": 2, "meanings": { "1": ["English meaning", "Kannada meaning"], ... } }
// Meanings already written are kept unless --force is given.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [src, ...flags] = process.argv.slice(2);
const { chapter, meanings } = JSON.parse(readFileSync(src, 'utf8'));
const file = join(ROOT, 'content', `chapter-${String(chapter).padStart(2, '0')}.json`);
const data = JSON.parse(readFileSync(file, 'utf8'));
let added = 0, kept = 0;
for (const [n, [en, kn]] of Object.entries(meanings)) {
  const v = data.verses.find((x) => x.verse === Number(n));
  if (!v) { console.error(`no verse ${chapter}.${n}`); process.exitCode = 1; continue; }
  if (v.meaning?.en && !flags.includes('--force')) { kept++; continue; }
  if (!en || !kn) { console.error(`${chapter}.${n}: empty meaning`); process.exitCode = 1; continue; }
  v.meaning = { en: en.trim(), kn: kn.trim() }; added++;
}
writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const empty = data.verses.filter((v) => !v.meaning?.en).map((v) => v.verse);
console.log(`chapter ${chapter}: added ${added}, kept ${kept}; still empty: ${empty.length ? empty.join(',') : 'none'}`);
