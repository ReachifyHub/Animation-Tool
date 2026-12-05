# Deterministic Animation Rules

Remotion renders frames in arbitrary order and across parallel workers. Every animation in this studio MUST be a pure function of `frame` (and `fps`).

## Forbidden Patterns
1. **`Date.now()` / `performance.now()`**: Causes non-repeatable drift and broken renders.
2. **Unseeded `Math.random()`**: Causes frame flicker and cross-worker divergence. Always use `createRng(hashSeed("entity-id"))` or `seededNoise(seed, x)` from `src/engine/core/DeterministicRandom.ts`.
3. **Standalone `requestAnimationFrame` loops**: Desynchronizes Three.js state from Remotion frame capture. All animation lives inside `controller.update(ctx, camera, scene)`.
4. **CSS `transition` or `@keyframes` animations**: Ignored or frozen unpredictably by Remotion frame stepping. Compute overlay opacity, clip paths, and typography state directly from `useCurrentFrame()`.
5. **Frame-delta physics accumulation (`pos += vel * dt`)**: Breaks random-access seeking (`seekTo`) and still rendering. Always compute closed-form trajectories `pos(t)` from `ctx.time` or `ctx.shotProgress`, OR pre-simulate a deterministic table during `init()`.

## Approved Animation Primitives
- `CameraTimeline` + `camPresets` (`src/engine/camera/timeline.ts`, `presets.ts`) for cut-safe camera blending and micro-handheld shake (`handheldOffset`).
- `ease3`, `clamp01`, `smoothstep`, `slerpLook` for crisp ease-in-out motion without overshoot.
- `Character3D.pose(action, timeSec, speakLevel)` (`idle`, `walk`, `talk`, `point`, `work`, `wave`, `cheer`, `sit`) driven by live word timestamps (`isSpeaking` window) + `reactionLeadFrame`.
- `ParticleSystem` (`src/engine/world/particles.ts`) evaluating closed-form trajectories (`smoke`, `sparks`, `dust`, `splashes`, `debris`, `rain`) deterministically from `frame` and `fps`.
- `WaterRig` (`src/engine/world/water.ts`) scrolling normal textures and gentle waves by `ctx.time`.
