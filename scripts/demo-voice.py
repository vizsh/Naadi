"""Renders the demo's narration to audio with Kokoro (open-source neural TTS, Apache-2.0).

Reads src/lib/demo/narration.json (written by `npm run demo:script`), or with --book stories the
scenarios' src/lib/demo/stories.json (written by `npm run story:script`), speaks each line's
`speak` text, and writes public/demo/voice/<id>.mp3 plus manifest.json with each clip's exact
duration, which the player uses to keep picture and sound in step. Unchanged lines are skipped.

    python -m venv .tts-venv && .tts-venv/Scripts/pip install "kokoro>=0.9.4" soundfile
    .tts-venv/Scripts/python scripts/demo-voice.py            # or: --voice bf_emma --speed 0.98
"""
import argparse, hashlib, json, re, sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src" / "lib" / "demo" / "narration.json"
OUT = ROOT / "public" / "demo" / "voice"
STORIES = ROOT / "src" / "lib" / "demo" / "stories.json"
STORIES_OUT = ROOT / "public" / "demo" / "stories"
RATE = 24000

# words the voice would otherwise spell out or guess at, as Kokoro phoneme hints
PRONOUNCE = [
    (r"\bNAADI\b", "[Naadi](/nˈɑːdi/)"),
    (r"\bIchalkaranji\b", "[Ichalkaranji](/ɪʧəlkəɹˈʌnʤi/)"),
    (r"\bLoom 0?(\d)\b", r"Loom \1"),
    (r"\b3D\b", "three-D"),
    (r"\bWhatsApp\b", "WhatsApp"),
]


def spoken(text: str) -> str:
    for pat, rep in PRONOUNCE:
        text = re.sub(pat, rep, text)
    return text


def spoken_hi(text: str) -> str:
    return re.sub(r"\bLoom 0?(\d)\b", r"लूम \1", text)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", default="af_heart", help="Kokoro voice, e.g. af_heart, af_bella, bf_emma")
    ap.add_argument("--speed", type=float, default=1.0)
    ap.add_argument("--force", action="store_true", help="render every line again")
    ap.add_argument("--lang", default="en", choices=["en", "hi"], help="hi: the Hindi narration, with a Hindi voice")
    ap.add_argument("--book", default="demo", choices=["demo", "stories"], help="stories: the scenarios (src/lib/demo/stories.json)")
    a = ap.parse_args()

    if a.book == "stories":
        # every scenario's lines in one book, keyed "<scenario>.<beat>", files "<scenario>-<beat>.mp3"
        src = json.loads(STORIES.read_text(encoding="utf-8"))
        data = {"lines": [{**l, "id": f"{sid}.{l['id']}"} for sid, sc in src["scenarios"].items() for l in sc["lines"]]}
        base = STORIES_OUT
    else:
        data = json.loads(SRC.read_text(encoding="utf-8"))
        base = OUT
    out = base / "hi" if a.lang == "hi" else base
    if a.lang == "hi" and a.voice == "af_heart":
        a.voice = "hf_alpha"
    out.mkdir(parents=True, exist_ok=True)
    man_path = out / "manifest.json"
    manifest = json.loads(man_path.read_text(encoding="utf-8")) if man_path.exists() else {}
    old = manifest.get("lines", {})
    lang = "h" if a.lang == "hi" else "b" if a.voice.startswith("b") else "a"
    pipe = KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M")

    lines = {}
    for line in data["lines"]:
        text = spoken_hi(line["hi"]["speak"]) if a.lang == "hi" else spoken(line["speak"])
        h = hashlib.sha1(f"{a.voice}|{a.speed}|{text}".encode()).hexdigest()[:12]
        f = out / f"{line['id'].replace('.', '-')}.mp3"
        if not a.force and old.get(line["id"], {}).get("hash") == h and f.exists():
            lines[line["id"]] = old[line["id"]]
            continue
        chunks = [np.asarray(audio, dtype=np.float32) for _, _, audio in pipe(text, voice=a.voice, speed=a.speed) if audio is not None]
        if not chunks:
            print(f"  no audio for {line['id']}", file=sys.stderr)
            continue
        # a breath between sentences Kokoro split, and a short tail so a clip never ends clipped
        gap = np.zeros(int(RATE * 0.12), dtype=np.float32)
        audio = np.concatenate([x for c in chunks for x in (c, gap)] + [np.zeros(int(RATE * 0.18), dtype=np.float32)])
        peak = float(np.max(np.abs(audio))) or 1.0
        audio = (audio / peak * 0.89).astype(np.float32)  # about -1 dBFS
        sf.write(f, audio, RATE, format="MP3")
        web = "/demo/stories/" if a.book == "stories" else "/demo/voice/"
        lines[line["id"]] = {"file": f"{web}{'hi/' if a.lang == 'hi' else ''}{f.name}", "duration": round(len(audio) / RATE, 3), "hash": h}
        print(f"  {line['id']}: {lines[line['id']]['duration']:.2f} s")

    manifest = {"engine": "Kokoro-82M", "voice": a.voice, "speed": a.speed, "rate": RATE, "lines": lines}
    man_path.write_text(json.dumps(manifest, indent=1) + "\n", encoding="utf-8")
    total = sum(v["duration"] for v in lines.values())
    print(f"{len(lines)} clips, {total:.1f} s of narration -> {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
