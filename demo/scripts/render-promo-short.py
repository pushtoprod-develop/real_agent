#!/usr/bin/env python3
"""Cut a localised promo from the verified Propvia screen recording."""
import json
import os
from pathlib import Path
import subprocess
import textwrap

root = Path(__file__).resolve().parents[1]
os.chdir(root)
ffmpeg = os.environ.get("FFMPEG_BIN", "ffmpeg")
language = os.environ.get("DEMO_LANGUAGE", "hi")
if language not in {"hi", "mr"}:
    raise ValueError("DEMO_LANGUAGE must be hi or mr")
track_language = {"hi": "hin", "mr": "mar"}[language]
audio = Path("audio") / language
scenes = json.loads((audio / "timing.json").read_text())
# Select the hook, inventory, requirements, matches, selection, draft and CTA.
cuts = [
    ("assets/promo-hook.mp4", 0, 9),
    ("recordings/scene-03.mp4", 9.0, 7.5),
    ("recordings/scene-04.mp4", 9.5, 8),
    ("recordings/scene-05.mp4", 3.0, 10),
    ("recordings/scene-06.mp4", 1.1, 7),
    ("recordings/scene-06.mp4", 11.2, 9),
    ("assets/promo-end.png", 0, 8.5),
]


def run(*args):
    subprocess.run([ffmpeg, "-v", "error", "-nostdin", "-y", *map(str, args)], check=True)


# Show the buyer's brief, then flash the real results before the walkthrough.
run("-loop", "1", "-framerate", "30", "-i", "assets/promo-start.png",
    "-ss", "4", "-i", "recordings/scene-05.mp4", "-filter_complex",
    "[0:v]trim=duration=4.5,setpts=PTS-STARTPTS,setsar=1,format=yuv420p[hook];"
    "[1:v]trim=duration=4.5,setpts=PTS-STARTPTS,setsar=1,format=yuv420p[proof];"
    "[hook][proof]concat=n=2:v=1:a=0[video]",
    "-map", "[video]", "-r", "30", "-c:v", "libx264", "-preset", "fast",
    "-crf", "20", "assets/promo-hook.mp4")

def timestamp(seconds):
    ms = round(seconds * 1000)
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"


def encode(source, offset, duration, destination, voice, speed, still):
    video = ["-loop", "1", "-framerate", "30", "-i", source] if still else ["-ss", offset, "-i", source]
    run(*video, "-i", voice, "-map", "0:v", "-map", "1:a", "-t", duration,
        "-vf", "fps=30,scale=1920:1080,tpad=stop_mode=clone:stop_duration=1",
        "-c:v", "libx264", "-threads", "4", "-preset", "fast", "-crf", "23",
        "-maxrate", "1600k", "-bufsize", "3200k", "-pix_fmt", "yuv420p",
        "-af", f"atempo={speed},aresample=48000,adelay=280:all=1,apad",
        "-c:a", "aac", "-b:a", "96k", destination)


captions = []
segments = []
position = 0
for index, ((source, offset, duration), scene) in enumerate(zip(cuts, scenes, strict=True), 1):
    beat, = scene["beats"]
    speed = max(1.0, beat["seconds"] / (duration - 0.55))
    if speed > 1.2:
        raise ValueError(f"Shorten the narration for shot {index} ({speed:.2f}x).")
    segment = audio / f"short-{index:02}.mp4"
    encode(source, offset, duration, segment, audio / beat["file"], speed, source.endswith(".png"))
    segments.append(f"file '{segment.name}'")
    lines = textwrap.wrap(beat["text"], width=39, break_long_words=False, break_on_hyphens=False)
    start = position + .28
    spoken = beat["seconds"] / speed
    chunks = [lines[i:i+2] for i in range(0, len(lines), 2)]
    words = len(beat["text"].split())
    for chunk in chunks:
        end = start + spoken * len(" ".join(chunk).split()) / words
        captions.append(f"{len(captions)+1}\n{timestamp(start)} --> {timestamp(end)}\n" + "\n".join(chunk))
        start = end
    position += duration

(audio / "short-concat.txt").write_text("\n".join(segments) + "\n")
subtitle = Path(f"output/propvia-subtitles-{language}.srt")
subtitle.write_text("\n\n".join(captions) + "\n", encoding="utf-8")
run("-f", "concat", "-safe", "0", "-i", audio / "short-concat.txt", "-i", subtitle,
    "-map", "0:v", "-map", "0:a", "-map", "1:s", "-c:v", "copy",
    "-af", "loudnorm=I=-16:TP=-1.5:LRA=7", "-ar", "48000", "-c:a", "aac", "-b:a", "96k",
    "-c:s", "mov_text", "-metadata:s:a:0", f"language={track_language}", "-metadata:s:s:0", f"language={track_language}",
    "-disposition:s:0", "0", "-t", position, "-movflags", "+faststart", f"output/propvia-demo-{language}.mp4")
run("-i", f"output/propvia-demo-{language}.mp4", "-map", "0:a", "-c:a", "libmp3lame", "-b:a", "96k",
    f"output/propvia-voiceover-{language}.mp3")
