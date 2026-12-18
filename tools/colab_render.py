"""Chant audio on a free Google Colab GPU. Not for this laptop: it needs an NVIDIA GPU.

Say which verses to render. It never renders "everything" by accident (that is 700 verses).

    python colab_render.py 1.2-1.7          a range (1.2-7 means the same)
    python colab_render.py 1.2 1.5 2.1-2.5  several
    python colab_render.py --approved       every approved verse that has no audio yet
    python colab_render.py --list 1.2-1.7   show what would be rendered, then stop

Steps (Colab: new notebook -> Runtime -> Change runtime type -> T4 GPU), all in one cell:

    !git clone -q https://github.com/vidyadheeshp/nitya-gita
    !cp nitya-gita/tools/*.py nitya-gita/content/chapter-*.json .
    !git clone -q --depth 1 https://github.com/prathoshap/vagdhenu
    !git clone -q --depth 1 https://github.com/NVIDIA/BigVGAN
    !grep -vE "^(spaces)?$|^#" vagdhenu/demo/requirements.txt > req.txt
    !pip install -q uv
    !uv venv --python 3.10 /content/venv   # clean env: Colab's TensorFlow/JAX/numpy 2 clash with the pins
    !uv pip install -q --python /content/venv/bin/python -r req.txt lameenc matplotlib pyyaml tqdm "pyarrow<21"
    !/content/venv/bin/python colab_render.py 1.2-1.7
    !zip -qr audio.zip public
    from google.colab import files; files.download("audio.zip")

Then extract audio.zip into the project folder, so the files land in public/audio/.
Verses whose full.mp3 is already in the repository are skipped.
"""
import io
import json
import os
import sys
import wave
from pathlib import Path

# Colab ships TensorFlow and JAX built for numpy 2, but this stack pins numpy 1.26. Keep transformers off them.
os.environ.update(USE_TF="0", USE_JAX="0", USE_TORCH="1")
os.environ["MPLBACKEND"] = "agg"  # Colab sets a notebook-only backend that BigVGAN's matplotlib import rejects

sys.path[:0] = [str(Path("vagdhenu/src").resolve()), str(Path("BigVGAN").resolve()), str(Path(__file__).parent)]

WEIGHTS = "prathoshap/vagdhenu"


def load_verses():
    """Every verse in the chapter files, in Gita order: [(chapter, verse_dict), ...]."""
    out = []
    for path in sorted(Path(".").glob("chapter-*.json")):
        chapter = json.loads(path.read_text(encoding="utf-8"))
        out += [(chapter["chapter"], v) for v in chapter["verses"]]
    return out


def select(verses, specs, approved):
    keys = [f"{c}.{v['verse']}" for c, v in verses]
    chosen = set()
    if approved:
        chosen |= {f"{c}.{v['verse']}" for c, v in verses if v.get("reviewed")}
    for spec in specs:
        start, _, end = spec.partition("-")
        end = end or start
        if "." not in end:
            end = f"{start.split('.')[0]}.{end}"
        for ref in (start, end):
            if ref not in keys:
                sys.exit(f"There is no verse {ref}.")
        chosen |= set(keys[keys.index(start): keys.index(end) + 1])
    return [(c, v) for c, v in verses if f"{c}.{v['verse']}" in chosen]


def wav_bytes(rate, audio):
    import numpy as np

    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
    return buf.getvalue()


def main():
    args = sys.argv[1:]
    list_only = "--list" in args
    specs = [a for a in args if not a.startswith("--")]
    approved = "--approved" in args
    if not specs and not approved:
        sys.exit(__doc__.split("Steps")[0].strip())

    from render_audio import parts, to_mp3  # needs lameenc

    todo = []
    for c, v in select(load_verses(), specs, approved):
        folder = Path("public/audio") / f"{c}-{v['verse']}"
        if (Path("nitya-gita") / folder / "full.mp3").exists():
            print(f"{c}.{v['verse']}: already has audio, skipped")
            continue
        todo.append((c, v, folder))
    clips = sum(len(list(parts(v))) for _, v, _ in todo)
    print(f"{len(todo)} verse(s), {clips} clips: " + ", ".join(f"{c}.{v['verse']}" for c, v, _ in todo))
    if list_only or not todo:
        return

    from huggingface_hub import hf_hub_download
    from render_core import Renderer, detect_meter_key

    bank = Path("vagdhenu/src/reference_bank")
    renderer = Renderer(
        hf_hub_download(WEIGHTS, "voice_steer_ema_2026-06-17.pt"),
        hf_hub_download(WEIGHTS, "voc_bigvgan_EMA_2026-06-11.pth"),
        str(bank / "bank.json"),
        vocab_file=str(bank / "vocab.txt"),
    )
    for c, v, folder in todo:
        folder.mkdir(parents=True, exist_ok=True)
        # One meter per verse, judged on the whole shloka; a single pada is too short to judge.
        meter = v["chandas"] if v["chandas"] == "anushtubh" else detect_meter_key(" ।\n".join(v["padas"]))
        for name, text, hint in parts(v):
            target = folder / f"{name}.mp3"
            if target.exists():
                continue
            rate, audio = renderer.render_one(text, "gadya" if hint == "gadya" else meter)
            target.write_bytes(to_mp3(wav_bytes(rate, audio)))
            print(target, flush=True)
    print("done: now zip the public folder and download it")


if __name__ == "__main__":
    main()
