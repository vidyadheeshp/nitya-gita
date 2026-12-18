// Marks verses as reviewed (or not).
//   node tools/approve.mjs 1.2-1.7            approve a range
//   node tools/approve.mjs 2.1-2.10 3.5       several ranges and single verses
//   node tools/approve.mjs --undo 1.4         take approval back
//   node tools/approve.mjs --list             show what is approved and what is waiting
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const undo = args.includes('--undo');
const file = (c) => join(ROOT, 'content', `chapter-${String(c).padStart(2, '0')}.json`);
const chapters = Array.from({ length: 18 }, (_, i) => JSON.parse(readFileSync(file(i + 1), 'utf8')));
const all = chapters.flatMap((ch) => ch.verses.map((v) => ({ key: `${ch.chapter}.${v.verse}`, v })));

if (args.includes('--list')) {
  for (const ch of chapters) {
    const done = ch.verses.filter((v) => v.reviewed).length;
    console.log(`chapter ${String(ch.chapter).padStart(2)}: ${done}/${ch.verses.length} approved`);
  }
  const total = all.filter((x) => x.v.reviewed).length;
  console.log(`total: ${total}/${all.length} approved; next to review: ${all.find((x) => !x.v.reviewed)?.key ?? 'none'}`);
  process.exit(0);
}

const index = (ref) => {
  const i = all.findIndex((x) => x.key === ref);
  if (i < 0) { console.error(`No verse ${ref}`); process.exit(1); }
  return i;
};
let changed = 0;
for (const spec of args.filter((a) => !a.startsWith('--'))) {
  const [from, to = from] = spec.split('-');
  const full = (r) => (r.includes('.') ? r : `${from.split('.')[0]}.${r}`); // "1.2-7" means 1.2 to 1.7
  for (let i = index(from); i <= index(full(to)); i++) {
    if (all[i].v.reviewed === !undo) continue;
    if (!undo && !(all[i].v.meaning?.en && all[i].v.meaning?.kn)) { console.error(`${all[i].key}: no meaning written, not approved`); continue; }
    all[i].v.reviewed = !undo; changed++;
  }
}
chapters.forEach((ch) => writeFileSync(file(ch.chapter), JSON.stringify(ch, null, 2) + '\n'));
console.log(`${changed} verse(s) ${undo ? 'un-approved' : 'approved'}.`);
