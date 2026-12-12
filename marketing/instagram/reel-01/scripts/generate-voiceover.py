#!/usr/bin/env python3
"""Generate measured Indian English narration for the six Reel scenes."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import re
import subprocess

root = Path(__file__).resolve().parents[1]
audio = root / "audio"
audio.mkdir(exist_ok=True)
edge = os.environ.get("EDGE_TTS_BIN", "edge-tts")
engine = os.environ.get("REEL_ENGINE", "edge")
if engine not in {"edge", "say"}:
    raise ValueError("REEL_ENGINE must be edge or say")
voice = os.environ.get("REEL_VOICE", "en-IN-NeerjaExpressiveNeural" if engine == "edge" else "Aman")
ffmpeg = os.environ.get("FFMPEG_BIN", "ffmpeg")
probe = os.environ.get("FFPROBE_BIN", "ffprobe")
lines = [section.split("\n", 1)[1].strip() for section in
         re.split(r"^## ", (root / "narration.md").read_text(), flags=re.M)[1:]]
slots = [5, 5, 5, 5, 6, 4]


def generate(item):
    index, (text, slot) = item
    clip = audio / f"scene-{index:02}.mp3"
    spoken = text.replace("BHK", "B H K").replace("Propvia", "Prop vee ah")
    if engine == "edge":
        subprocess.run([edge, "--voice", voice, "--rate=+0%",
                        "--text", spoken, "--write-media", str(clip)], check=True, timeout=45)
        length = float(subprocess.check_output([probe, "-v", "error", "-show_entries",
            "format=duration", "-of", "csv=p=0", str(clip)], text=True))
    else:
        source = audio / f"scene-{index:02}.aiff"
        wav = audio / f"scene-{index:02}.say.wav"
        subprocess.run(["say", "-v", voice, "-r", "145", "-o", str(source), spoken], check=True)
        info = subprocess.check_output(["afinfo", str(source)], text=True)
        length = float(re.search(r"estimated duration:\s*([\d.]+)", info).group(1))
        subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@48000", str(source), str(wav)], check=True)
        subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(wav), "-ar", "48000", "-ac", "1",
                        "-c:a", "libmp3lame", "-b:a", "128k", str(clip)], check=True)
    return {"scene": index, "file": clip.name, "seconds": length,
            "slot": slot, "text": text}


with ThreadPoolExecutor(max_workers=3) as jobs:
    timing = list(jobs.map(generate, enumerate(zip(lines, slots, strict=True), 1)))
(audio / "timing.json").write_text(json.dumps(timing, indent=2))
print([(beat["scene"], round(beat["seconds"], 2)) for beat in timing])
