# 14-Step Video Production Workflow

Follow this exact sequence whenever creating a new animated video project from a creative prompt, voiceover audio file, and `words.json` timestamps.

1. **Read the Creative Prompt**: Identify target aspect ratio (default `1080x1920` @ `30fps`), visual style (`cartoon-3d-ink`, `clean-cel`, `realistic-lit`, or `blueprint-cad`), mood/lighting, and key storytelling beats.
2. **Inspect Voiceover & Timestamps**: Place audio at `public/projects/<slug>/voiceover.wav` and timestamps at `src/projects/<slug>/words.json`. Run `parseWordTimestamps()` to verify monotonic times and non-empty words. Never modify narration wording or invent timestamps.
3. **Establish Factual & Structural Requirements**: Note real-world mechanisms, proportions, scale ratios, historical details, or scientific concepts required so the 3D scene explains accurately rather than vaguely.
4. **Select a Starting Scenario Template**: Choose from `src/templates/scenarios/`:
   - `engineering-explainer`
   - `mechanical-product`
   - `infrastructure`
   - `historical-reconstruction`
   - `scientific-visualization`
   - `what-if-scenario`
   - `cinematic-storytelling`
5. **Divide Narration into Visual Beats**: Call `buildVisualBeats(words, fps)` to segment narration by pauses, punctuation, emphasis words, and reaction lead frames.
6. **Choose Reusable Assets**: Browse `/ASSET_CATALOGUE.md` (or the Studio UI Assets tab) and pick existing 2D/3D characters, buildings, bridges, machinery, vehicles, props, trees, particles, textures, lighting, camera presets, and SFX. Declare every used ID in `project.assetIds`.
7. **Isolate Project Code**: Create `src/projects/<slug>/{story.ts,world.ts,index.ts}` and register in `src/projects/registry.ts`. Do not rewrite `SceneComposition.tsx` or `Root.tsx`.
8. **Design Deterministic Camera & Character Motion**: Build `CameraTimeline` keyframes aligned to `shot.startFrame`/`shot.endFrame` with `ease3`, `slerpLook`, and camera presets (`orbitalReveal`, `craneSweep`, `dollyPush`, `trackingFollow`, `aerialEstablish`).
9. **Synchronize Visual Events to Words**: Map beat transitions, emphasis highlights, structural reveals, and character speaking/pointing poses directly to `beat.startFrame` and word windows.
10. **Place SFX & Ducking Music**: Generate `AudioCueEvent[]` using `buildCueSheetFromBeats(...)`, adding impact/whoosh/chime SFX at beat anchors and a music bed automatically ducked beneath spoken words.
11. **Render Keyframe Preview Stills**: Run `npm run render:stills -- --project <id> --scale 0.5 --quality standard`.
12. **Build & Inspect Contact Sheet**: Run `npm run sheet -- --dir out/<id>/stills --out out/<id>/sheet.png` and inspect every tile for geometry intersection, dark lighting, blank frames, or unreadable framing.
13. **Encode Final Video**: Run `npm run render:video -- --project <id> --quality production`.
14. **Verify Output with Automated QA**: Run `npm run qa:video -- --video out/<id>/render.mp4 --stills out/<id>/stills --project <slug>` and confirm zero errors before delivery.
