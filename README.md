# Nitya Gita (नित्यगीता)

One shloka of the Bhagavad Gita a day, with audio, padaccheda, vigraha, anvaya and meaning in English and Kannada.
Static site on GitHub Pages. No login, no installation. Day 1 is shloka 1.1 on 20 December 2026.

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
