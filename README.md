# Nitya Gita (नित्यगीता)

One shloka of the Bhagavad Gita a day: the text, its meaning in English and Kannada, and the chant (audio).
Static site on GitHub Pages. No login, no installation. Day 1 is shloka 1.1 on 20 December 2026.

## The whole Gita is drafted

All 701 verses (18 chapters) have their text, English meaning and Kannada meaning. **Nothing is public until you
approve it.** Each verse has `"reviewed": false` until then, and a verse that is not approved is left out of the
public site even on its day. Day 1 (20 Dec 2026) is 1.1; the last day, 701, is 18.78.

Weekly routine:

1. Send the reviewer the review link (`<siteUrl>review/`); he checks the next week of verses.
2. `node tools/approve.mjs 1.8-1.14` marks what he approved (`--list` shows progress, `--undo` takes one back).
3. Commit and push. Render audio for the approved verses (see `tools/colab_render.py`) and push that too.

The Sanskrit text comes from the open dataset at github.com/gita/gita (Unlicense), corrected for typing glitches by
`tools/import_text.mjs`. The meanings were drafted by Claude and are **not yet checked by a scholar**.

## Review a shloka

1. `node src/build.mjs --preview`
2. Open `dist-preview/index.html` in a browser and read the page in both languages.
3. Correct the text in `content/chapter-NN.json`.
4. Set `"reviewed": true` for that verse.

**A verse that is not marked reviewed is left out of the public site, even on its day.**

## Review online

Every push also publishes all drafts at `<siteUrl>review/`. Send that link to the reviewer; each page has
WhatsApp buttons for feedback. The address is unlisted, not secret.

## Commands

| Command | What it does |
|---|---|
| `node src/build.mjs --preview` | everything, drafts included, in `dist-preview/` |
| `node src/build.mjs` | public site in `dist/` |
| `tools/colab_render.py` | chant audio in bulk on a free Colab GPU (steps are at the top of the file) |
| `python tools/render_audio.py 1.2` | spot-fix audio through the public demo (very small free allowance) |

Posts for each day are written to `posts/<chapter>-<verse>.txt` and the pictures to `cards/` inside the built site.

## Settings

`config.json` holds the name, site address, launch date and unlock time. `siteUrl` must match the repository
name, or link previews and the links in posts will be wrong.

## Credits

Chant audio: [Vāgdhenu](https://github.com/prathoshap/vagdhenu) by Prof. Prathosh A P (Apache-2.0).
