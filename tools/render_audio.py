"""Render chant audio for verses that do not have it yet, using the public Vagdhenu demo.

    pip install -r tools/requirements.txt
    python tools/render_audio.py 1.1 1.2      # these verses
    python tools/render_audio.py              # every verse missing audio

The demo runs on a shared free GPU and refused further requests after a single render in testing,
so treat this as a spot-fix tool. For real batches use tools/colab_render.py (one verse needs 5 or 6 clips).
"""
import io
import json
import sys
import urllib.request
import wave
from pathlib import Path

import lameenc

ROOT = Path(__file__).resolve().parent.parent
API = "https://prathoshap-vagdhenu-demo.hf.space/gradio_api/call/synthesize"
METERS = {"anushtubh": "__auto__"}  # other chandas: add the demo's dropdown name here


def chant(text, meter):
    body = json.dumps({"data": [text, meter, 60]}).encode()
    req = urllib.request.Request(API, body, {"Content-Type": "application/json"})
    event = json.load(urllib.request.urlopen(req, timeout=60))["event_id"]
    stream = urllib.request.urlopen(f"{API}/{event}", timeout=300).read().decode()
    kind = None
    for line in stream.splitlines():
        if line.startswith("event:"):
            kind = line.split(":", 1)[1].strip()
        elif line.startswith("data:") and kind == "complete":
            url = json.loads(line[5:])[0]["url"]
            return urllib.request.urlopen(url, timeout=120).read()
        elif line.startswith("data:") and kind == "error":
            raise RuntimeError(f"demo refused: {line[5:].strip()} (daily limit is the usual cause)")
    raise RuntimeError("no audio returned")


def to_mp3(wav_bytes):
    with wave.open(io.BytesIO(wav_bytes)) as w:
        if w.getsampwidth() != 2:
            raise RuntimeError("expected 16-bit audio")
        enc = lameenc.Encoder()
        enc.set_bit_rate(64)
        enc.set_in_sample_rate(w.getframerate())
        enc.set_channels(w.getnchannels())
        enc.set_quality(2)
        return bytes(enc.encode(w.readframes(w.getnframes()))) + bytes(enc.flush())


def parts(v):
    p = v["padas"]
    join = lambda a, b: a[:-1] + b if a.endswith("-") else f"{a} {b}"  # a trailing hyphen continues the word
    p_clean = [x.replace("-", "") for x in p]
    if v.get("speaker"):
        yield "speaker", v["speaker"], "gadya"
    meter = METERS.get(v["chandas"], "__auto__")
    yield "full", f"{join(p[0], p[1])} ।\n{join(p[2], p[3])} ॥", meter
    for i, pada in enumerate(p_clean, 1):
        yield f"p{i}", pada, meter


def main(wanted):
    for path in sorted((ROOT / "content").glob("chapter-*.json")):
        chapter = json.loads(path.read_text(encoding="utf-8"))
        for v in chapter["verses"]:
            if wanted and f"{chapter['chapter']}.{v['verse']}" not in wanted:
                continue
            folder = ROOT / "public" / "audio" / f"{chapter['chapter']}-{v['verse']}"
            for name, text, meter in parts(v):
                target = folder / f"{name}.mp3"
                if target.exists():
                    continue
                folder.mkdir(parents=True, exist_ok=True)
                target.write_bytes(to_mp3(chant(text, meter)))
                print(f"{target.relative_to(ROOT)}  {target.stat().st_size // 1024} KB", flush=True)


if __name__ == "__main__":
    main(sys.argv[1:])
