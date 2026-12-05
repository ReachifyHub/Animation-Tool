# Voiceover-First Audio Pipeline

The voiceover recording and its `words.json` word-level timestamp file are the **single source of truth** for pacing, duration, captions, beat switching, and music ducking.

## Input Contract
A project supplies:
- `public/projects/<slug>/voiceover.wav` (stereo or mono PCM WAV / MP3).
- `src/projects/<slug>/words.json`:
```json
[
  { "word": "Every", "start": 0.12, "end": 0.44 },
  { "word": "suspension", "start": 0.48, "end": 1.12 }
]
```

## Beat Grouping (`VoiceBeatEngine.ts`)
- `parseWordTimestamps(raw)`: Validates JSON with Zod, enforces finite `start`/`end` (`end > start`), and preserves original word order without rewriting text.
- `buildVisualBeats(words, fps)`: Segments words into meaningful visual beats using pauses (`>= 0.35s`), sentence boundaries (`.!?`), emphasis words, and target beat lengths, computing `startFrame`, `endFrame`, `reactionLeadFrame` (6 frames early), semantic `tags` (`impact`, `water`, `mechanical`, `motion`, `reveal`), and `suggestedTransition`.
- `beatsToShots(beats, defaultLight, totalFrames)`: Converts beats into camera-ready `ShotSpec[]` with automatic pacing variations.
- `buildCaptionChunks(words, fps, maxWordsPerChunk)`: Generates frame-exact karaoke-highlighted caption windows.

## Automated Speech Ducking & SFX (`AudioCueEngine.ts`)
- Inside `SceneComposition.tsx`, background music uses `duckVolumeAtFrame(globalFrame, fps, words, base, ducked)` with smooth `140ms` attack and `250ms` release envelopes so narration always cuts through clearly.
- `buildCueSheetFromBeats(beats, { musicSrc, totalFrames })` places `/assets/audio/sfx/*.wav` triggers cleanly on beat starts and transition moments.
- For standalone mastering or external validation, run:
```bash
npm run audio:mix -- --project <slug>
```
which applies `ffmpeg` speech-window ducking, delays SFX cues, limits peaks to `0.95`, and outputs `out/<slug>/mix.wav`.
