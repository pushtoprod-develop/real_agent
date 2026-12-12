#!/usr/bin/env python3
"""Compose the 30-second vertical Reel, original music bed and captions."""
from array import array
import json
from math import exp, pi, sin
import os
from pathlib import Path
import subprocess
import textwrap
import wave

root = Path(__file__).resolve().parents[1]
os.chdir(root)
ffmpeg = os.environ.get("FFMPEG_BIN", "ffmpeg")
ffprobe = os.environ.get("FFPROBE_BIN", "ffprobe")
beats = json.loads(Path("audio/timing.json").read_text())
recordings = json.loads(Path("recordings/manifest.json").read_text())


def ff(*args):
    subprocess.run([ffmpeg, "-v", "error", "-nostdin", "-y", *map(str, args)], check=True)


def duration(path):
    return float(subprocess.check_output([ffprobe, "-v", "error", "-show_entries",
        "format=duration", "-of", "csv=p=0", str(path)], text=True))


def stamp(seconds, ass=False):
    ms = round(seconds * (100 if ass else 1000))
    if ass:
        return f"{ms // 360000}:{ms // 6000 % 60:02}:{ms // 100 % 60:02}.{ms % 100:02}"
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"


def picture(name, matte, length, source=None, crop=None, zoom=False):
    destination = f"recordings/cut-{name}.mp4"
    args = ["-loop", "1", "-framerate", "30", "-i", f"assets/{matte}.png"]
    if source:
        video = f"recordings/{source}.webm"
        lead = max(0, duration(video) - recordings[source]["elapsed"] - .12)
        args += ["-ss", f"{lead:.3f}", "-i", video]
        filters = f"[1:v]crop={crop},scale=928:588:flags=lanczos,setsar=1,fps=30,tpad=stop_mode=clone:stop_duration=1[ui];[0:v][ui]overlay=76:718"
    elif zoom:
        filters = "[0:v]scale=2160:3840,zoompan=z='min(1.025,1+on*0.00034)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1080x1920:fps=30"
    else:
        filters = "[0:v]null"
    ff(*args, "-filter_complex_threads", 1, "-filter_complex", filters, "-t", length,
       "-an", "-c:v", "libx264", "-threads", 4, "-preset", "fast", "-crf", 23,
       "-pix_fmt", "yuv420p", "-r", 30, destination)
    return f"file 'cut-{name}.mp4'\n"


cuts = [
    picture("hook-1", "hook-sheet", 2.5, zoom=True),
    picture("hook-2", "hook-chat", 2.5, zoom=True),
    picture("requirements", "requirements", 5, "requirements", "936:594:278:124"),
    picture("find", "find", 5, "find", "950:602:280:80"),
    picture("results", "results", 7, "results", "958:606:280:6"),
    picture("share", "share", 4, "share", "904:574:256:136"),
    picture("cta", "cta", 4),
]
Path("recordings/concat-reel.txt").write_text("".join(cuts))
ff("-f", "concat", "-safe", 0, "-i", "recordings/concat-reel.txt", "-c", "copy", "recordings/reel-base.mp4")

srt = []
ass = []
at = 0
for beat in beats:
    index = beat["scene"]
    delay = .15
    available = beat["slot"] - delay - .08
    speed = max(1.0, beat["seconds"] / available)
    if speed > 1.15:
        raise RuntimeError(f"Scene {index} is too wordy ({speed:.2f}x).")
    effect = f"atempo={speed:.5f}," if speed > 1 else ""
    ff("-i", f"audio/{beat['file']}", "-af",
       f"{effect}adelay={round(delay*1000)},apad,atrim=duration={beat['slot']}",
       "-ar", 48000, "-ac", 1, f"audio/scene-{index:02}.wav")
    lines = textwrap.wrap(beat["text"], width=29, break_long_words=False, break_on_hyphens=False)
    groups = [lines[i:i+2] for i in range(0,len(lines),2)]
    total_words = len(beat["text"].split())
    begin = at+delay
    for group in groups:
        length = (beat["seconds"]/speed) * len(" ".join(group).split()) / total_words
        end = begin+length
        srt.append(f"{len(srt)+1}\n{stamp(begin)} --> {stamp(end)}\n" + "\n".join(group))
        caption = r"\N".join(group)
        for phrase in ("Excel", "WhatsApp", "BHK", "Find Matches", "DEMO"):
            caption = caption.replace(phrase, r"{\c&HFFF1B8&}" + phrase + r"{\c&HFFFFFF&}")
        ass.append(f"Dialogue: 0,{stamp(begin,True)},{stamp(end,True)},Caption,,0,0,0,,"
                   + r"{\fad(110,90)\an5\pos(540,1515)\fscx96\fscy96\t(0,170,\fscx100\fscy100)}" + caption)
        begin = end
    at += beat["slot"]

Path("output/propvia-reel-01.srt").write_text("\n\n".join(srt)+"\n")
Path("assets/captions.ass").write_text("""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,Arial,57,&H00FFFFFF,&H00FFFFFF,&H302A170F,&H60000000,-1,0,0,0,100,100,0,0,3,12,0,5,60,60,0,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""+"\n".join(ass)+"\n")

# Original instrumental bed: quiet, rounded synth notes, a soft pulse and small UI tones.
rate = 24000
track = array("h")
chords = [(48,55,60,64),(45,52,57,60),(41,48,53,57),(43,50,55,59)]
tones = [2.48,5,10,15,22,26]
for index in range(rate*30):
    t = index/rate
    chord = chords[int(t/2.4)%len(chords)]
    step = int(t/.3)
    progress = t-step*.3
    note = chord[(0,2,1,3,1,2,3,2)[step%8]]+12
    hz = 440*2**((note-69)/12)
    phase = 2*pi*hz*progress
    key = (sin(phase)+.22*sin(2*phase))*exp(-9*progress)*min(1,progress*130)
    pulse = t%0.6
    kick = sin(2*pi*(47*pulse + 1.5*(1-exp(-22*pulse))))*exp(-32*pulse)
    ping = 0
    for event in tones:
        elapsed = t-event
        if 0 < elapsed < .19:
            ping += sin(2*pi*830*elapsed)*exp(-23*elapsed)*min(1,elapsed*200)
    fade = min(1,t*5,(30-t)*3)
    track.append(int((.25*key+.12*kick+.11*ping)*fade*32767))
with wave.open("audio/music-original.wav","wb") as music:
    music.setparams((1,2,rate,0,"NONE","not compressed"))
    music.writeframes(track.tobytes())

Path("audio/concat-reel.txt").write_text("".join(f"file 'scene-{index:02}.wav'\n" for index in range(1,7)))
ff("-f","concat","-safe",0,"-i","audio/concat-reel.txt","-af","loudnorm=I=-16:TP=-1.8:LRA=6",
   "-ar",48000,"audio/narration.wav")
ff("-i","audio/narration.wav","-c:a","libmp3lame","-b:a","112k","output/propvia-reel-01-voiceover.mp3")
ff("-i","recordings/reel-base.mp4","-an","-t",30,
   "-c:v","libx264","-threads",4,"-preset","fast","-crf",22,"-maxrate","2800k","-bufsize","5600k",
   "-pix_fmt","yuv420p","-movflags","+faststart","output/propvia-reel-01-silent.mp4")
ff("-i","output/propvia-reel-01-silent.mp4","-i","audio/narration.wav","-i","audio/music-original.wav",
   "-i","output/propvia-reel-01.srt",
   "-filter_complex","[2:a]volume=0.19[m];[1:a][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.84[a]",
   "-map","0:v","-map","[a]","-map","3:0","-t",30,"-c:v","copy","-c:a","aac","-b:a","112k","-c:s","mov_text",
   "-metadata:s:s:0","language=eng",
   "-movflags","+faststart","output/propvia-reel-01.mp4")
