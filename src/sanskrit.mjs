// Devanagari helpers: script conversion and laghu/guru syllable marking.

const VOWELS = { अ: 'a', आ: 'ā', इ: 'i', ई: 'ī', उ: 'u', ऊ: 'ū', ऋ: 'ṛ', ॠ: 'ṝ', ऌ: 'ḷ', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au' };
const MATRAS = { 'ा': 'ā', 'ि': 'i', 'ी': 'ī', 'ु': 'u', 'ू': 'ū', 'ृ': 'ṛ', 'ॄ': 'ṝ', 'ॢ': 'ḷ', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au' };
const CONSONANTS = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'ṅ', च: 'c', छ: 'ch', ज: 'j', झ: 'jh', ञ: 'ñ',
  ट: 'ṭ', ठ: 'ṭh', ड: 'ḍ', ढ: 'ḍh', ण: 'ṇ', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'ś', ष: 'ṣ', स: 's', ह: 'h', ळ: 'ḷ',
};
const MARKS = { 'ं': 'ṃ', 'ः': 'ḥ', 'ँ': 'm̐', 'ऽ': '’', '।': '|', '॥': '||' };
const VIRAMA = '्';
const LONG = new Set(['ā', 'ī', 'ū', 'ṝ', 'e', 'ai', 'o', 'au']);

export function toIAST(text) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (CONSONANTS[c]) {
      const next = text[i + 1];
      out += CONSONANTS[c];
      if (next === VIRAMA) i++;
      else if (MATRAS[next]) { out += MATRAS[next]; i++; }
      else out += 'a';
    } else out += VOWELS[c] ?? MARKS[c] ?? c;
  }
  return out;
}

// Kannada and Devanagari blocks are laid out in parallel, 0x380 apart. Dandas stay as they are.
// Kannada usage writes a nasal before a consonant of its own class as an anusvara (ಪಾಂಡವ, ಸಂಜಯ, not ಪಾಣ್ಡವ, ಸಞ್ಜಯ).
const NASAL_BEFORE = /[ङ]्(?=[कखगघ])|[ञ]्(?=[चछजझ])|[ण]्(?=[टठडढ])|[न]्(?=[तथदध])|[म]्(?=[पफबभ])/g;
export function toKannada(text) {
  text = text.replace(NASAL_BEFORE, 'ं');
  return [...text].map((c) => {
    const code = c.codePointAt(0);
    return code >= 0x0901 && code <= 0x094d ? String.fromCodePoint(code + 0x380) : c;
  }).join('');
}

/** Syllables of one pada as [{ text, guru }]. Spaces are kept on the syllable that follows. */
export function syllables(pada) {
  pada = pada.replace(/-/g, '');
  const out = [];
  let pending = ''; // consonants (and spaces) waiting for their vowel
  let cluster = 0;  // number of consonants waiting
  const push = (text, long) => {
    if (cluster > 1 && out.length) out.at(-1).guru = true; // a conjunct makes the previous syllable heavy
    out.push({ text: pending + text, guru: long });
    pending = '';
    cluster = 0;
  };
  for (let i = 0; i < pada.length; i++) {
    const c = pada[i];
    if (CONSONANTS[c]) {
      cluster++;
      const next = pada[i + 1];
      if (next === VIRAMA) { pending += c + next; i++; }
      else if (MATRAS[next]) { i++; push(c + next, LONG.has(MATRAS[next])); }
      else push(c, false);
    } else if (VOWELS[c]) push(c, LONG.has(VOWELS[c]));
    else if ((c === 'ं' || c === 'ः') && out.length) { out.at(-1).text += c; out.at(-1).guru = true; }
    else pending += c;
  }
  if (pending.trim() && out.length) { // closing consonant, e.g. अब्रवीत्
    out.at(-1).text += pending;
    out.at(-1).guru = true;
  }
  return out;
}
