// Builds content/chapter-NN.json for all 18 chapters from the open Gita dataset (github.com/gita/gita, Unlicense).
// Only the Sanskrit text is taken. Meanings already written in the chapter files are kept; new verses get empty meanings.
//   node tools/import_text.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { syllables } from '../src/sanskrit.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'data', 'verse.json');
const URL_ = 'https://raw.githubusercontent.com/gita/gita/HEAD/data/verse.json';
if (!existsSync(CACHE)) { mkdirSync(dirname(CACHE), { recursive: true }); writeFileSync(CACHE, Buffer.from(await (await fetch(URL_)).arrayBuffer())); }
const data = JSON.parse(readFileSync(CACHE, 'utf8'));

const NAMES = [
  ['अर्जुनविषादयोगः', 'Arjuna Vishada Yoga', 'ಅರ್ಜುನವಿಷಾದಯೋಗ'], ['साङ्ख्ययोगः', 'Sankhya Yoga', 'ಸಾಂಖ್ಯಯೋಗ'],
  ['कर्मयोगः', 'Karma Yoga', 'ಕರ್ಮಯೋಗ'], ['ज्ञानकर्मसंन्यासयोगः', 'Jnana Karma Sannyasa Yoga', 'ಜ್ಞಾನಕರ್ಮಸಂನ್ಯಾಸಯೋಗ'],
  ['कर्मसंन्यासयोगः', 'Karma Sannyasa Yoga', 'ಕರ್ಮಸಂನ್ಯಾಸಯೋಗ'], ['आत्मसंयमयोगः', 'Atma Samyama Yoga', 'ಆತ್ಮಸಂಯಮಯೋಗ'],
  ['ज्ञानविज्ञानयोगः', 'Jnana Vijnana Yoga', 'ಜ್ಞಾನವಿಜ್ಞಾನಯೋಗ'], ['अक्षरब्रह्मयोगः', 'Akshara Brahma Yoga', 'ಅಕ್ಷರಬ್ರಹ್ಮಯೋಗ'],
  ['राजविद्याराजगुह्ययोगः', 'Raja Vidya Raja Guhya Yoga', 'ರಾಜವಿದ್ಯಾರಾಜಗುಹ್ಯಯೋಗ'], ['विभूतियोगः', 'Vibhuti Yoga', 'ವಿಭೂತಿಯೋಗ'],
  ['विश्वरूपदर्शनयोगः', 'Vishvarupa Darshana Yoga', 'ವಿಶ್ವರೂಪದರ್ಶನಯೋಗ'], ['भक्तियोगः', 'Bhakti Yoga', 'ಭಕ್ತಿಯೋಗ'],
  ['क्षेत्रक्षेत्रज्ञविभागयोगः', 'Kshetra Kshetrajna Vibhaga Yoga', 'ಕ್ಷೇತ್ರಕ್ಷೇತ್ರಜ್ಞವಿಭಾಗಯೋಗ'], ['गुणत्रयविभागयोगः', 'Gunatraya Vibhaga Yoga', 'ಗುಣತ್ರಯವಿಭಾಗಯೋಗ'],
  ['पुरुषोत्तमयोगः', 'Purushottama Yoga', 'ಪುರುಷೋತ್ತಮಯೋಗ'], ['दैवासुरसम्पद्विभागयोगः', 'Daivasura Sampad Vibhaga Yoga', 'ದೈವಾಸುರಸಂಪದ್ವಿಭಾಗಯೋಗ'],
  ['श्रद्धात्रयविभागयोगः', 'Shraddhatraya Vibhaga Yoga', 'ಶ್ರದ್ಧಾತ್ರಯವಿಭಾಗಯೋಗ'], ['मोक्षसंन्यासयोगः', 'Moksha Sannyasa Yoga', 'ಮೋಕ್ಷಸಂನ್ಯಾಸಯೋಗ'],
];

// The dataset has typing glitches: a vowel sign typed before its consonant (श्िच for श्चि), stray nukta marks, and श्रृ for शृ.
export const fix = (s) => s.replace(/्ि(\p{Lo})/gu, '्$1ि').replace(/ि्(\p{Lo})/gu, '्$1ि').replace(/ृ़/g, 'ॄ').replace(/़/g, '').replace(/श्रृ/g, 'शृ')
  .replace(/मोक्षकाङ्क्षि(?![भ])(?=\s*[।॥]|$)/u, 'मोक्षकाङ्क्षिभिः'); // 17.25 is cut short in the dataset

const SPEAKERS = [[/^धृतराष्ट्र\s*उवाच/, 'धृतराष्ट्र उवाच'], [/^स(?:ञ्ज|ंज)य\s*उवाच/, 'सञ्जय उवाच'], [/^अर्जुन\s*उवाच/, 'अर्जुन उवाच'], [/^श्री\s*भगवानुवाच/, 'श्रीभगवानुवाच']];
const count = (s) => syllables(s).length;

/** Cut a half-verse into two pādas at the middle syllable, marking a split word with a trailing hyphen. */
function halve(half) {
  const syl = syllables(half);
  const k = Math.round(syl.length / 2);
  const a = syl.slice(0, k).map((s) => s.text).join('').trim();
  const b = syl.slice(k).map((s) => s.text).join('');
  const midWord = !b.startsWith(' ');
  return [midWord ? a + '-' : a, b.trim()];
}

function parse(x) {
  let t = fix(x.text).trim().replace(/।+\s*\d+\.\d+(?:-\d+)?\s*।+.*$/s, '').trim();
  let speaker = null;
  for (const [re, name] of SPEAKERS) { const m = t.match(re); if (m) { speaker = name; t = t.slice(m[0].length); break; } }
  const segs = t.split(/[\n।॥]+/).map((s) => s.trim()).filter(Boolean);
  const flags = [];
  let padas;
  if (segs.length === 4) padas = segs;
  else if (segs.length === 2) padas = segs.flatMap(halve);
  else { flags.push(`${segs.length} segments`); padas = segs.length > 4 ? segs.slice(0, 4) : [...segs, '', '', '', ''].slice(0, 4); }
  const sizes = padas.map((p) => count(p));
  const same = sizes.every((n) => n === sizes[0]);
  const chandas = same && sizes[0] === 8 ? 'anushtubh' : 'other';
  if (!same) flags.push(`pāda sizes ${sizes.join('/')}`);
  return { speaker, padas, chandas, flags, sizes };
}

const report = [];
for (let c = 1; c <= 18; c++) {
  const file = join(ROOT, 'content', `chapter-${String(c).padStart(2, '0')}.json`);
  const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  const oldBy = new Map((old?.verses ?? []).map((v) => [v.verse, v]));
  const verses = data.filter((x) => x.chapter_number === c).sort((a, b) => a.verse_number - b.verse_number).map((x) => {
    const p = parse(x);
    const prev = oldBy.get(x.verse_number);
    if (p.flags.length) report.push(`${c}.${x.verse_number}: ${p.flags.join('; ')}`);
    // Keep what a human already reviewed or wrote; only the text structure is regenerated for new verses.
    const v = { verse: x.verse_number, reviewed: prev?.reviewed ?? false };
    if (p.speaker) v.speaker = p.speaker;
    v.chandas = p.chandas; v.padas = p.padas; v.meaning = prev?.meaning ?? { en: '', kn: '' };
    return v;
  });
  const [sa, en, kn] = NAMES[c - 1];
  writeFileSync(file, JSON.stringify({ chapter: c, name: { sa, en, kn }, verses }, null, 2) + '\n');
}
console.log(`wrote 18 chapters, ${data.length} verses`);
console.log(report.length ? `needs a look (${report.length}):\n` + report.join('\n') : 'no irregular verses');
