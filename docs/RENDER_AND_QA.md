# Rendering & Visual QA Guide

Every project must pass still-frame inspection and automated `qa-video` checks before delivery.

## 1. Render Selected Preview Stills
```bash
npm run render:stills -- --project <id> --scale 0.5 --quality standard --captions true
```
- Omit `--frames` to auto-sample across beginning, transitions, climax, and ending, or pass `--frames 0,90,180,320`.
- Outputs PNGs to `out/<id>/stills/frame_XXXX.png`.

## 2. Generate & Inspect Contact Sheet
```bash
npm run sheet -- --dir out/<id>/stills --out out/<id>/sheet.png
```
Open `out/<id>/sheet.png` and verify:
- Characters and props are grounded (no floating limbs or Z-fighting).
- Silhouettes and ink outlines read crisply against background skies/fog.
- Lighting/color grade fits the narrative mood without blown-out whites or muddy blacks.
- Word captions sit cleanly inside the safe bottom margin without clipping vital 3D subjects.

## 3. Render Final MP4 Video
```bash
npm run render:video -- --project <id> --quality production --captions true
```
- Encodes `yuv420p` H.264 MP4 via `@remotion/renderer`.
- Use `--frames 0-90` during fast iteration tests.

## 4. Run Automated QA Checks
```bash
npm run qa:video -- --video out/<id>/render.mp4 --stills out/<id>/stills --project <slug>
```
`qa-video.mjs` checks:
- No missing `/public/assets/...` or `/public/projects/...` audio files referenced in `src/`.
- Zero references to `references/frames` or `references/sheets`.
- Monotonic `words.json` timestamps covered by `voiceover.wav` duration (`ffprobe`).
- Still PNG luminance & contrast via `ffmpeg signalstats` (catches blank white, blank black, or flat uniform frames).
- Video stream dimensions, frame rate, `yuv420p`, audio stream integrity, and `blackdetect`.
