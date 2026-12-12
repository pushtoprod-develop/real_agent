#!/usr/bin/env python3
"""Synthesize narration beats and write measured timing metadata."""
import json
import os
import re
import subprocess
from pathlib import Path

DEMO = Path(__file__).resolve().parents[1]
language = os.environ.get("DEMO_LANGUAGE", "en")
if language not in {"en", "hi", "mr"}:
    raise ValueError("DEMO_LANGUAGE must be en, hi or mr")
AUDIO = DEMO / "audio" if language == "en" else DEMO / "audio" / language
AUDIO.mkdir(parents=True, exist_ok=True)
script = "narration.md" if language == "en" else f"narration-{language}.md"
engine = os.environ.get("DEMO_ENGINE", "edge")
if engine not in {"edge", "say"}:
    raise ValueError("DEMO_ENGINE must be edge or say")
default_voice = {"en": "en-IN-NeerjaExpressiveNeural", "hi": "hi-IN-SwaraNeural", "mr": "mr-IN-AarohiNeural"}[language]
voice = os.environ.get("DEMO_VOICE", default_voice if engine == "edge" else {"en": "Aman", "hi": "Lekha", "mr": "Aarohi"}[language])
probe = os.environ.get("FFPROBE_BIN", "ffprobe")
ffmpeg = os.environ.get("FFMPEG_BIN", "ffmpeg")
buyer_voices = {"hi": "hi-IN-MadhurNeural", "mr": "mr-IN-ManoharNeural"}
edge = os.environ.get("EDGE_TTS_BIN", "edge-tts")
targets = [7, 7, 8, 10, 7, 10, 7] if language in {"hi", "mr"} else [15, 15, 25, 25, 30, 25, 15, 15]
sections = re.split(r"^## ", (DEMO / "scripts" / script).read_text(), flags=re.M)[1:]
scenes = []
for index, (section, target) in enumerate(zip(sections, targets, strict=True), 1):
    title, body = section.split("\n", 1)
    beats = []
    for number, text in enumerate(body.strip().split("\n\n"), 1):
        if engine == "edge":
            file = AUDIO / f"{index:02}-{number}.mp3"
            rate = "+0%" if language in buyer_voices else "-4%"
            def speak(line, speaker, destination, pitch="+0Hz"):
                subprocess.run([edge, "--voice", speaker, f"--rate={rate}", f"--pitch={pitch}",
                                "--text", line, "--write-media", str(destination)],
                               check=True, timeout=35)
            if language in buyer_voices and " / " in text:
                buyer, agent = text.split(" / ", 1)
                first = file.with_name(f"{file.stem}-buyer.mp3")
                second = file.with_name(f"{file.stem}-agent.mp3")
                speak(buyer, buyer_voices[language], first, "-2Hz")
                speak(agent, voice, second)
                subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(first), "-i", str(second),
                    "-filter_complex", "[0:a]apad=pad_dur=0.18[a];[a][1:a]concat=n=2:v=0:a=1",
                    "-c:a", "libmp3lame", str(file)], check=True)
            else:
                speak(text, voice, file)
            duration = float(subprocess.check_output([probe, "-v", "error", "-show_entries",
                "format=duration", "-of", "csv=p=0", str(file)], text=True))
        else:
            file = AUDIO / f"{index:02}-{number}.aiff"
            spoken = text.replace("Propvia", "Prop vee ah")
            subprocess.run(["say", "-v", voice, "-r", "117", "-o", str(file), spoken], check=True)
            info = subprocess.check_output(["afinfo", str(file)], text=True)
            duration = float(re.search(r"estimated duration:\s*([\d.]+)", info).group(1))
        if duration < 0.5:
            raise RuntimeError(f"Empty speech output: {file}")
        beats.append(dict(file=file.name, text=text.replace("B H K", "BHK").replace(" / ", " — "), seconds=duration))
    length = max(target, sum(beat["seconds"] + .42 for beat in beats) + .6)
    gap = (length - sum(beat["seconds"] for beat in beats) - .65) / len(beats)
    position = .55
    for beat in beats:
        beat["start"] = round(position, 3)
        position += beat["seconds"] + gap
    scenes.append(dict(scene=index, title=title, length=round(length, 3), beats=beats))
    print(f"{title}: {length:.2f}s")
(AUDIO / "timing.json").write_text(json.dumps(scenes, indent=2))
