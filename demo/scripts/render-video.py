#!/usr/bin/env python3
"""Render synchronised H.264 video, narration, and English subtitles."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import textwrap

root = Path(__file__).resolve().parents[1]
os.chdir(root)
ffmpeg = os.environ.get("FFMPEG_BIN", "ffmpeg")
ffprobe = os.environ.get("FFPROBE_BIN", "ffprobe")
parser = argparse.ArgumentParser()
parser.add_argument("--voice-only", action="store_true", help="Keep the existing silent MP4 and replace narration and captions")
args = parser.parse_args()
scenes = json.loads(Path("recordings/scene-manifest.json").read_text())
if len(scenes) != 8 or any(scene["elapsed"] + 0.15 < scene["length"] for scene in scenes):
    raise RuntimeError("Record all eight scenes at full speed before rendering.")


def run(*args):
    subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin", "-y", *map(str, args)], check=True)


def duration(file):
    return float(subprocess.check_output([ffprobe, "-v", "error", "-show_entries",
        "format=duration", "-of", "csv=p=0", str(file)], text=True))


def stamp(seconds):
    ms = round(seconds * 1000)
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"


if args.voice_only:
    timing = json.loads(Path("audio/timing.json").read_text())
    for scene, updated in zip(scenes, timing, strict=True):
        previous = scene["beats"]
        scene["beats"] = [
            {**beat, "start": anchor["start"]}
            for beat, anchor in zip(updated["beats"], previous, strict=True)
        ]
subtitles = []
start = 0
for scene in scenes:
    key = f"{scene['scene']:02}"
    target = duration(f"recordings/scene-{key}.mp4") if args.voice_only else scene["length"]
    if not args.voice_only:
        source = Path("recordings") / scene["raw"]
        lead = max(0, duration(source) - scene["elapsed"] - 0.10)
        fade = (f",fade=t=in:st=0:d=0.16,fade=t=out:st={target - .18}:d=0.18"
                if scene["scene"] in (1, 8) else "")
        run("-ss", f"{lead:.3f}", "-i", source, "-an", "-t", target,
            "-vf", f"fps=30,scale=1920:1080:flags=lanczos,tpad=stop_mode=clone:stop_duration=1{fade}",
            "-c:v", "libx264", "-threads", "4", "-preset", "fast", "-crf", "24",
            "-maxrate", "1400k", "-bufsize", "2800k", "-pix_fmt", "yuv420p",
            f"recordings/scene-{key}.mp4")
    inputs = []
    filters = []
    for index, beat in enumerate(scene["beats"]):
        inputs += ["-i", f"audio/{beat['file']}"]
        following = scene["beats"][index+1]["start"] if index+1 < len(scene["beats"]) else target
        slot = following - beat["start"] - 0.16
        tempo = max(1, beat["seconds"] / slot)
        if tempo > 1.25:
            raise RuntimeError(f"Narration beat {index+1} in scene {key} needs a shorter line ({tempo:.2f}x)")
        rate = f"atempo={tempo:.6f}," if tempo > 1 else ""
        filters.append(f"[{index}:a]{rate}aresample=48000,adelay={round(beat['start']*1000)}:all=1[a{index}]")
        lines = textwrap.wrap(beat["text"], width=43, break_long_words=False, break_on_hyphens=False)
        chunks = [lines[i:i+2] for i in range(0, len(lines), 2)]
        total = sum(len(" ".join(chunk).split()) for chunk in chunks)
        at = start + beat["start"]
        for chunk in chunks:
            length = beat["seconds"] / tempo * len(" ".join(chunk).split()) / total
            subtitles.append(f"{len(subtitles)+1}\n{stamp(at)} --> {stamp(at+length)}\n" + "\n".join(chunk))
            at += length
    tracks = "".join(f"[a{i}]" for i in range(len(inputs)//2))
    filters.append(f"{tracks}amix=inputs={len(inputs)//2}:normalize=0,apad,atrim=duration={target}[voice]")
    run(*inputs, "-filter_complex", ";".join(filters), "-map", "[voice]", "-c:a", "pcm_s16le", f"audio/scene-{key}.wav")
    start += target
    print(f"Rendered scene {key}", flush=True)

Path("recordings/concat.txt").write_text("".join(f"file 'scene-{i:02}.mp4'\n" for i in range(1, 9)))
Path("audio/concat.txt").write_text("".join(f"file 'scene-{i:02}.wav'\n" for i in range(1, 9)))
Path("output/propvia-subtitles.srt").write_text("\n\n".join(subtitles) + "\n")
if not args.voice_only:
    run("-f", "concat", "-safe", "0", "-i", "recordings/concat.txt", "-c", "copy", "-movflags", "+faststart", "output/propvia-demo-silent.mp4")
run("-f", "concat", "-safe", "0", "-i", "audio/concat.txt", "-af", "loudnorm=I=-16:TP=-1.5:LRA=7",
    "-ar", "48000", "-c:a", "pcm_s16le", "audio/narration.wav")
run("-i", "audio/narration.wav", "-c:a", "libmp3lame", "-b:a", "96k", "output/propvia-voiceover.mp3")
run("-i", "output/propvia-demo-silent.mp4", "-i", "audio/narration.wav", "-i", "output/propvia-subtitles.srt",
    "-map", "0:v", "-map", "1:a", "-map", "2:s", "-c:v", "copy", "-c:a", "aac", "-b:a", "96k",
    "-c:s", "mov_text", "-metadata:s:s:0", "language=eng", "-disposition:s:0", "0",
    "-t", duration("output/propvia-demo-silent.mp4"),
    "-movflags", "+faststart", "output/propvia-demo.mp4")
