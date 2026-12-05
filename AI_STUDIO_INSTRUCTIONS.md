# AI Studio Director Instructions — Reusable 3D Animation Studio

This document is the **primary engineering & directing specification** for Google AI Studio and any coding agent working in this repository. Keep `/SKILL.md` intact for Claude-compatible archival context, and treat this file + `/docs/*` + `/ASSET_CATALOGUE.md` as the authoritative instructions for every new video production.

---

## 1. What This Repository Does

This codebase is a **reusable, deterministic 3D animation production studio** powered by:
- **Three.js + React Three Fiber (`@react-three/fiber`)** for stylized 3D worlds, characters, vehicles, structures, and physics-inspired motion.
- **Remotion (`remotion`, `@remotion/three`, `@remotion/player`, `@remotion/renderer`)** for frame-locked composition, audio mixing, still extraction, and MP4 rendering.
- **Calibrated Post-Processing Stack (`src/engine/render/*`)**: depth-normal `InkPass` silhouettes, selective `LensBlur` DOF, luminance-gated `BloomEffect`, `ToneMappingMode.NEUTRAL`, 7 `GradeEffect` color LUTs, and deterministic `GrainEffect`.
- **Voiceover-First Beat Engine (`src/engine/voice/VoiceBeatEngine.ts`)**: consumes pre-recorded voiceover WAV/MP3 + authoritative word-level timestamp JSON (`words.json`) to derive synchronized visual beats, shots, captions, character talking/reaction leads, and music ducking.

**Important**: When creating a new video, **do NOT rebuild the engine**. Create a new isolated project folder under `src/projects/<slug>/` and register it in `src/projects/registry.ts`.

---

## 2. File Boundaries (Modify vs. Leave Untouched)

### Normally Leave Untouched (Shared Studio Infrastructure)
- `src/engine/**/*` — Core Remotion composition, deterministic PRNG, `ResourceManager`, quality profiles, camera timeline/presets, post-processing shaders, toon/3D character rigs, world builders, voice beat engine, and audio cue synthesizer.
- `src/assets/**/*` — Reusable 18-category asset builders and `ASSET_CATALOGUE`. *(Only extend if adding a genuinely reusable studio-wide asset, and register it in `src/assets/catalogue.ts` + `ASSET_CATALOGUE.md`.)*
- `src/templates/scenarios/**/*` — The 7 scenario starter templates.
- `src/remotion/ProjectComposition.tsx`, `src/remotion/Root.tsx`, `src/remotion/index.ts` — Auto-discovers everything exported in `PROJECTS` (`src/projects/registry.ts`).
- `scripts/*.mjs` — Headless rendering, contact-sheet assembly, audio mixing, and QA checks.
- `references/**` — Archival visual style reference frames and reports ONLY. **Never import, copy, or reference files inside `references/frames/` or `references/sheets/` from `src/` or `public/`.**

### Files to Create or Modify for Each New Video
1. `public/projects/<slug>/voiceover.wav` (the pre-recorded voiceover file).
2. `public/projects/<slug>/music.wav` (optional or selected from `/public/assets/audio/music/*.wav`).
3. `src/projects/<slug>/words.json` (authoritative word-level timestamps).
4. `src/projects/<slug>/story.ts` (visual beats mapped from `words.json`, shot specs, camera keys, audio cues).
5. `src/projects/<slug>/world.ts` (3D scene assembly reusing `src/assets` builders & `src/engine` helpers + `dispose()`).
6. `src/projects/<slug>/index.ts` (exports `ProjectDefinition`).
7. `src/projects/registry.ts` (add the new project to `PROJECTS`).

---

## 3. Authoritative Voiceover-First Rule (Non-Negotiable)

Every video driven by voiceover accepts:
1. A creative prompt / subject brief.
2. A pre-recorded voiceover audio file (`public/projects/<slug>/voiceover.wav`).
3. An authoritative word-level timestamp JSON file (`src/projects/<slug>/words.json`) containing `[{ "word": string, "start": number, "end": number }]`.
4. Optional visual references.

**Strict Rules:**
- **NEVER** rewrite, paraphrase, truncate, or reorder the supplied voiceover narration.
- **NEVER** invent, fabricate, or guess word timestamps. Parse the exact file with `parseWordTimestamps()`.
- Use `buildVisualBeats(words, fps)` to group words into natural beats driven by pauses, punctuation, emphasis words, and target beat lengths.
- Trigger character mouth/speaking energy on live word windows (`t >= word.start && t <= word.end`) and trigger anticipation/gesture leads via `reactionLeadFrame` (6 frames before beat change).
- Preserve the authoritative narration duration: `durationInFrames = Math.ceil((lastWordEnd + tailPadSec) * fps)`.

---

## 4. Mandatory 14-Step Production Sequence

Follow `/docs/WORKFLOW_14_STEPS.md` in exact order for every new video:
1. Read the user's creative prompt and style preferences.
2. Inspect the supplied voiceover WAV (`ffprobe`) and validate `words.json` (`parseWordTimestamps`).
3. Identify subject facts, spatial scale, engineering/historical mechanics, and visual accuracy requirements.
4. Pick a starting scenario template from `src/templates/scenarios/*` (or blend multiple builders).
5. Group `words.json` into narrative visual beats (`buildVisualBeats`).
6. Select matching assets from `/ASSET_CATALOGUE.md` (18 categories; prefer reuse over rewriting geometry).
7. Create `src/projects/<slug>/{story.ts,world.ts,index.ts}` and register in `src/projects/registry.ts`.
8. Author deterministic camera curves (`CameraTimeline`, `presets.ts`), character poses, and beat-aligned object states.
9. Synchronize visual reveals, callouts, particle bursts, and transitions strictly to `frame` / `beat`.
10. Place SFX (`buildCueSheetFromBeats` or custom `AudioCueEvent[]`) and background music with automatic speech ducking (`duckVolumeAtFrame`).
11. Run `npm run render:stills` at `scale=0.5` across beat/transition keyframes.
12. Run `npm run sheet` and **visually inspect** every contact sheet PNG (fix clipping, lighting, framing, or missing silhouettes).
13. Run `npm run render:video` to encode final H.264 MP4 (`yuv420p`) and `npm run audio:mix` if an isolated mixed stem is needed.
14. Run `npm run qa:video -- --video <mp4> --stills <dir> --project <slug>` and report any remaining issues truthfully.

---

## 5. Non-Negotiable Determinism & Performance Rules

See `/docs/ANIMATION_RULES.md` and `/docs/PERFORMANCE_RULES.md`:
- **Zero wall-clock timing**: NEVER use `Date.now()`, `performance.now()`, `requestAnimationFrame`, or CSS `transition`/`animation`. Drive everything from Remotion `useCurrentFrame()` / `ctx.frame` and `ctx.fps`.
- **Zero `Math.random()`**: Use `createRng(hashSeed(...))` or `seededNoise` from `src/engine/core/DeterministicRandom.ts`.
- **Stable Canvas Keys**: `<ThreeCanvas>` mounts once per layer (`"main-canvas"` and `"prev-canvas"` during crossfades). Never key `<ThreeCanvas>` by `shot.id` or `frame`.
- **Zero Per-Frame Allocations**: Pre-allocate scratch `THREE.Vector3`, `THREE.Quaternion`, `THREE.Color`, and `InstancedMesh` matrices outside `update()`.
- **Mandatory Ownership & Cleanup**: Allocate procedural geometries/materials/textures through `ResourceManager` (`rm.trackGeometry`, `rm.trackMaterial`, `rm.trackTexture`, `rm.ctex`) and call `rm.disposeAll()` in `dispose()`.
- **Quality Modes**: Respect `ctx.quality` (`preview` | `standard` | `production`) for particle counts, shadow map resolution, DPR, and post-processing toggles.

---

## 6. Available Commands

```bash
npm run dev                     # Studio UI on port 3000 with Remotion Player & Asset Browser
npm run remotion:compositions   # List all registered project & template compositions
npm run render:stills -- --project <id> --scale 0.5 --quality standard
npm run sheet -- --dir out/<id>/stills --out out/<id>/sheet.png
npm run audio:mix -- --project <slug>
npm run render:video -- --project <id> --quality production
npm run qa:video -- --video out/<id>/render.mp4 --stills out/<id>/stills --project <slug>
```
