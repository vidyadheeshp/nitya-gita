"""Bulk chant audio on a free Google Colab GPU. Not for this laptop: it needs an NVIDIA GPU.

1. colab.research.google.com -> new notebook -> Runtime -> Change runtime type -> T4 GPU.
2. Upload (Files panel): tools/colab_render.py, tools/render_audio.py and the content/chapter-NN.json files.
3. Run this in one cell:

    !git clone -q --depth 1 https://github.com/prathoshap/vagdhenu
    !git clone -q --depth 1 https://github.com/NVIDIA/BigVGAN
    !grep -vE "^(spaces)?$|^#" vagdhenu/demo/requirements.txt > req.txt
    !pip install -q -r req.txt lameenc
    !pip uninstall -y -q torchvision   # Colab's copy no longer matches the pinned torch and breaks transformers
    !python colab_render.py
    !zip -qr audio.zip public
    from google.colab import files; files.download("audio.zip")

4. Extract audio.zip into the project folder, so the files land in public/audio/.
"""
import io
import json
import os
import sys
import wave

# Colab ships TensorFlow and JAX built for numpy 2, but this stack pins numpy 1.26. Keep transformers off them.
os.environ.update(USE_TF="0", USE_JAX="0", USE_TORCH="1")
from pathlib import Path

import numpy as np
from huggingface_hub import hf_hub_download

sys.path[:0] = [str(Path("vagdhenu/src").resolve()), str(Path("BigVGAN").resolve()), str(Path(__file__).parent)]

from render_audio import parts, to_mp3  # noqa: E402
from render_core import Renderer, detect_meter_key  # noqa: E402

WEIGHTS = "prathoshap/vagdhenu"


def wav_bytes(rate, audio):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
    return buf.getvalue()


def main():
    bank = Path("vagdhenu/src/reference_bank")
    renderer = Renderer(
        hf_hub_download(WEIGHTS, "voice_steer_ema_2026-06-17.pt"),
        hf_hub_download(WEIGHTS, "voc_bigvgan_EMA_2026-06-11.pth"),
        str(bank / "bank.json"),
        vocab_file=str(bank / "vocab.txt"),
    )
    for path in sorted(Path(".").glob("chapter-*.json")):
        chapter = json.loads(path.read_text(encoding="utf-8"))
        for v in chapter["verses"]:
            folder = Path("public/audio") / f"{chapter['chapter']}-{v['verse']}"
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


if __name__ == "__main__":
    main()
