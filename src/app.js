// Language and script choice, the 6 AM lock, audio playback and self-recording.
const root = document.documentElement;
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

for (const key of ['lang', 'script']) {
  const attr = `data-${key}`;
  const apply = (value) => {
    root.setAttribute(attr, value);
    for (const b of document.querySelectorAll(`[data-set-${key}]`)) b.setAttribute('aria-pressed', String(b.getAttribute(`data-set-${key}`) === value));
  };
  apply(store.get(key) || root.getAttribute(attr));
  for (const b of document.querySelectorAll(`[data-set-${key}]`)) {
    b.addEventListener('click', () => { const v = b.getAttribute(`data-set-${key}`); store.set(key, v); apply(v); });
  }
}

// Lock: pages are published a little early, so the clock decides when they open.
if (Number(root.dataset.unlock) > Date.now()) {
  document.querySelector('article').remove();
  document.getElementById('locked').hidden = false;
}

const now = Date.now();
const DAY = 86_400_000;

// Home page: the button to the newest open shloka.
const todayBtn = document.getElementById('today');
if (todayBtn) {
  const open = JSON.parse(todayBtn.dataset.list).filter(([, at]) => at <= now);
  if (open.length) {
    todayBtn.href = `d/${open.at(-1)[0]}/`;
    todayBtn.hidden = false;
    document.getElementById('soon').hidden = true;
  }
}

// Chapter cards: how many shlokas are open, shown as a progress bar.
for (const card of document.querySelectorAll('.ch[data-ats]')) {
  const open = card.dataset.ats.split(',').filter(Boolean).filter((at) => Number(at) <= now).length;
  const total = Number(card.dataset.total);
  const reviewCopy = card.style.getPropertyValue('--pct') !== '0%';
  if (!reviewCopy) {
    card.style.setProperty('--pct', `${Math.round((open / total) * 100)}%`);
    const meta = card.querySelector('.chmeta');
    if (open) meta.insertAdjacentHTML('beforeend', `<span class="openn">${open} open</span>`);
  }
  if (!open && !reviewCopy) card.classList.add('soon');
}

// Chapter page: tiles that are not open yet are greyed out; today's tile gets a gold ring.
for (const tile of document.querySelectorAll('.tile[data-at]')) {
  const at = Number(tile.dataset.at);
  if (at > now) { tile.classList.add('soon'); tile.removeAttribute('href'); }
  else if (at > 0 && now - at < DAY) tile.classList.add('today');
}

// Shloka page: the link to the next shloka stays hidden until that shloka opens.
for (const link of document.querySelectorAll('.versenav [data-at]')) {
  if (Number(link.dataset.at) > now) link.style.visibility = 'hidden';
}

const forward = document.getElementById('forward');
if (forward) {
  const open = JSON.parse(forward.dataset.list).filter(([, at]) => at <= Date.now());
  location.replace(open.length ? `../d/${open.at(-1)[0]}/` : '../');
}

const player = new Audio();
const slow = document.getElementById('slow');
let playing = null;
const stop = () => { player.pause(); playing?.classList.remove('on'); playing = null; };
player.addEventListener('ended', stop);
for (const b of document.querySelectorAll('.play')) {
  b.addEventListener('click', () => {
    const again = playing === b;
    stop();
    if (again) return;
    player.src = b.dataset.src;
    player.playbackRate = slow?.checked ? 0.75 : 1;
    playing = b;
    b.classList.add('on');
    player.play().catch(stop);
  });
}

const rec = document.getElementById('rec');
if (rec) {
  let recorder = null;
  rec.addEventListener('click', async () => {
    if (recorder) { recorder.stop(); return; }
    let stream;
    try {
      stop();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      alert('Microphone not available. Please allow microphone access and try again.');
      return;
    }
    const chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      const mine = document.getElementById('mine');
      mine.src = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }));
      mine.hidden = false;
      stream.getTracks().forEach((t) => t.stop());
      recorder = null;
      rec.classList.remove('on');
    };
    recorder.start();
    rec.classList.add('on');
  });
}

for (const b of document.querySelectorAll('[data-copy]')) {
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      b.classList.add('on');
      const note = b.parentElement.querySelector('.copied');
      if (note) { note.hidden = false; setTimeout(() => { note.hidden = true; }, 4000); }
    } catch { prompt('Copy the shloka', b.dataset.copy); }
  });
}

// Total visits from GoatCounter (needs "Allow adding visitor counts" in its settings). Shown only once it passes data-min.
const visits = document.getElementById('visits');
if (visits) {
  fetch('https://nitya-gita.goatcounter.com/counter/TOTAL.json')
    .then((r) => r.json())
    .then((d) => {
      const n = Number(String(d.count).replace(/\D/g, ''));
      if (n >= Number(visits.dataset.min)) {
        visits.textContent = n.toLocaleString('en-IN') + ' visits so far · ' + n.toLocaleString('kn-IN') + ' ಭೇಟಿಗಳು';
        visits.hidden = false;
      }
    })
    .catch(() => {});
}
