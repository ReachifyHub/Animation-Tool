# AI 3D Animation Studio

A reusable, deterministic 3D animation production system built with **Three.js**, **React Three Fiber**, and **Remotion**. Designed for voiceover-first animated explainers, mechanical cutaways, infrastructure walkthroughs, historical reconstructions, scientific visualizations, what-if scenarios, and cinematic shorts.

## Quick Start

```bash
npm install
npm run dev                     # Launch Studio Web UI (Remotion Player + Beat/Shot Inspector + 18-Category Asset Browser) on port 3000
npm run remotion:compositions   # Verify all registered projects & 7 template previews
```

## Core Architecture
- `src/engine/` — Deterministic Remotion + Three.js engine (`SceneComposition.tsx`, `ResourceManager`, `QualityProfile`, `CameraTimeline`, calibrated `InkPass`/`LensBlur`/`Bloom`/`GradeEffect` post-processing, 2D toon & articulated 3D characters, procedural sky/water/particles/transitions, `VoiceBeatEngine`, `WavSynth`, `AudioCueEngine`).
- `src/assets/` — Procedural 18-category asset library (`ASSET_CATALOGUE`) covering buildings, streets, construction, industrial, bridges/tunnels, vehicles, gears/pistons, furniture, vegetation, lighting/camera presets, particles, SFX, and music beds.
- `src/templates/scenarios/` — 7 ready-to-use scenario templates (`engineering-explainer`, `mechanical-product`, `infrastructure`, `historical-reconstruction`, `scientific-visualization`, `what-if-scenario`, `cinematic-storytelling`).
- `src/projects/` — Isolated per-video folders (`_starter`, `bridge`, and new custom projects) registered in `src/projects/registry.ts`.
- `scripts/` — Headless still rendering (`render-stills.mjs`), contact-sheet inspection (`contact-sheet.mjs`), voice-ducked audio mixing (`mix-audio.mjs`), MP4 rendering (`render-video.mjs`), and automated QA (`qa-video.mjs`).

## Production Guides
- Start here: [`AI_STUDIO_INSTRUCTIONS.md`](./AI_STUDIO_INSTRUCTIONS.md)
- Asset catalogue: [`ASSET_CATALOGUE.md`](./ASSET_CATALOGUE.md)
- 14-step workflow: [`docs/WORKFLOW_14_STEPS.md`](./docs/WORKFLOW_14_STEPS.md)
- Animation & determinism rules: [`docs/ANIMATION_RULES.md`](./docs/ANIMATION_RULES.md)
- GPU & memory rules: [`docs/PERFORMANCE_RULES.md`](./docs/PERFORMANCE_RULES.md)
- Voiceover & audio pipeline: [`docs/AUDIO_PIPELINE.md`](./docs/AUDIO_PIPELINE.md)
- Rendering & QA checks: [`docs/RENDER_AND_QA.md`](./docs/RENDER_AND_QA.md)

## License & Attribution
Preserves original MIT license (`/LICENSE`) and ReachifyHub Studio attribution alongside original procedural studio extensions.
