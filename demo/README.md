# Propvia product demo

The walkthrough is designed for independent agents and small agencies. It demonstrates the existing Propvia frontend with fictional Prime Properties records inside disposable Chromium contexts. Browser requests stay on localhost, including during the WhatsApp preview. The demo copies the prepared draft inside the isolated browser.

## Regenerate on macOS

Install Node.js 22.13+, Python 3, FFmpeg and FFprobe. The audio script defaults to the Neerja Expressive Indian English voice through Edge TTS. Install the `edge-tts` CLI and keep it on PATH, or set `EDGE_TTS_BIN`. Only the fictional narration script is sent to the speech service. For local synthesis on macOS, set `DEMO_ENGINE=say`; set `DEMO_VOICE` for a different installed voice. Use a separate shell to run the local app.

```sh
npm ci
npx playwright install chromium
export APP_ENV=local NEXT_PUBLIC_WORKSPACE_MODE=demo
export NEXT_PUBLIC_SUPABASE_URL='' NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='' SUPABASE_SECRET_KEY=''
npm run build
npm run start -- --hostname 127.0.0.1 --port 3200
```

Then run from the repository root.

```sh
python3 demo/scripts/generate-voiceover.py
node --experimental-strip-types demo/scripts/record-demo.ts
bash demo/scripts/render-video.sh
```

Set `DEMO_URL` if using a different localhost port. Set `FFMPEG_BIN` and `FFPROBE_BIN` if the binaries are outside your PATH. The recorder uses accessible controls and waits for each screen to render, then paces the actions to the measured narration beats. It saves eight raw WebM clips and a scene timing manifest under `demo/recordings`. The renderer trims the browser load-in, joins the video and audio, adjusts the narration pace without shifting pitch and normalises loudness, and writes switchable English captions plus a separate SRT.

The recorder also makes a thumbnail from a captured matching screen. The styling around the screenshot and the intro and closing cards are part of the video presentation. Generated media and intermediate files are ignored by Git.

## Replace narration on the existing footage

After editing `scripts/narration.md`, keep the same number of beats per scene. Generate the new clips and render with the original scene anchors and silent MP4.

```sh
python3 demo/scripts/generate-voiceover.py
bash demo/scripts/render-video.sh --voice-only
```

## Verify the export

```sh
ffprobe -v error -show_streams -show_format demo/output/propvia-demo.mp4
ffprobe -v error -show_streams -show_format demo/output/propvia-demo-silent.mp4
ffmpeg -v error -i demo/output/propvia-demo.mp4 -map 0:v -map 0:a -f null -
```

Review the captions and narration together. The video shows a frontend prototype with browser-local storage. Real customer data requires production authentication and agency isolation.

## Hindi and Marathi promos

The 59-second cuts share the English cover and English opening and closing cards. Hindi uses Swara narration and captions. Marathi uses Aarohi narration and captions. Both use the existing screen recordings. The opening previews the matching results before the walkthrough. Narration and cover artwork focus on the workflow and omit example prices and locations. In each script, the opening slash marks the hand-off between the buyer and agent’s voices.

```sh
node demo/scripts/render-promo-cards.mjs
DEMO_LANGUAGE=hi python3 demo/scripts/generate-voiceover.py
DEMO_LANGUAGE=hi python3 demo/scripts/render-promo-short.py
DEMO_LANGUAGE=mr python3 demo/scripts/generate-voiceover.py
DEMO_LANGUAGE=mr python3 demo/scripts/render-promo-short.py
```

The MP4s, SRTs, MP3s and shared `propvia-promo-cover-en.png` are in `demo/output`.
