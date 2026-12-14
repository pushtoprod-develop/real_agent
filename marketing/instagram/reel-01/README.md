# Propvia Instagram Reel #01

A 30-second vertical promotion for real estate agents. The spreadsheet and chat panels are fictional illustrations. All Propvia screens are recorded in the existing app inside clean local browser contexts. The matched properties are verified before capture. The workflow stops at the WhatsApp draft preview.

## Regenerate

Use Node.js 22.13+, Python 3, Playwright Chromium, FFmpeg, FFprobe, and Edge TTS. Set `EDGE_TTS_BIN`, `FFMPEG_BIN`, or `FFPROBE_BIN` when these tools are outside your PATH. On macOS, `REEL_ENGINE=say REEL_VOICE=Aman` uses the installed Indian-English voice without Edge TTS.

From the repository root, start the local build in a separate terminal.

```sh
npm ci
npx playwright install chromium
export APP_ENV=local NEXT_PUBLIC_WORKSPACE_MODE=demo
export NEXT_PUBLIC_SUPABASE_URL='' NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='' SUPABASE_SECRET_KEY=''
npm run build
npm run start -- --hostname 127.0.0.1 --port 3100
```

Then run the Reel pipeline.

```sh
reel=marketing/instagram/reel-01
node --experimental-strip-types "$reel/scripts/record-demo.ts"
node "$reel/scripts/render-graphics.mjs"
python3 "$reel/scripts/generate-voiceover.py"
bash "$reel/scripts/render-video.sh"
```

Set `REEL_URL` for a different localhost port. The capture blocks external requests. The speech tool receives only the fictional narration script. The renderer creates its own instrumental bed and UI tones, so there is no third-party music to download or license. Captions are embedded as a switchable subtitle track in the final video. The SRT and narration-only MP3 are also included.

Inspect each scene at 1080 × 1920 and verify the export with FFprobe.

```sh
ffprobe -v error -show_streams -show_format marketing/instagram/reel-01/output/propvia-reel-01.mp4
```

The Reel contains switchable English captions for players that support subtitle tracks; the separate SRT is provided for upload workflows that burn captions in the publishing tool. The DM and walkthrough copy are provided for the account that publishes the Reel.
