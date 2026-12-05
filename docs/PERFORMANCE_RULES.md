# Performance & Resource Ownership Rules

Keep scenes visually rich without exhausting headless WebGL memory or slowing multi-frame Remotion renders.

## Required Memory & GPU Discipline
1. **No Per-Frame Geometry/Material/Texture Creation**: Never call `new THREE.BoxGeometry()`, `new THREE.MeshStandardMaterial()`, `new THREE.CanvasTexture()`, or `new THREE.Vector3()` inside `controller.update(...)`. Allocate static meshes in `init()`, reuse pre-allocated module-level scratch vectors (`_v1`, `_m1`, `_q1`), and mutate existing transforms/matrices.
2. **Always Track & Dispose via `ResourceManager`**: Register every custom geometry, material, texture, and procedural `CanvasTexture` with `rm.trackGeometry`, `rm.trackMaterial`, `rm.trackTexture`, and `rm.ctex`. Ensure `controller.dispose()` calls `rm.disposeAll()`.
3. **Keep `<ThreeCanvas>` Mounted Across Cuts**: `SceneComposition.tsx` renders one primary `"main-canvas"` (plus `"prev-canvas"` strictly during crossfade windows). Never remount `<ThreeCanvas>` on shot changes—toggle visibility of shot-specific groups (`group.visible = inShot`) instead.
4. **Use `InstancedMesh` for Crowds & Foliage**: Trees, flowers, street bollards, structural rivets, sparks, and crowd packs must use `THREE.InstancedMesh` rather than dozens of separate draw calls.
5. **Respect `QualityMode` (`preview` | `standard` | `production`)**:
   - `preview`: DPR 1.0, `512px` shadows, simplified ink/lens passes, 0 multisampling — fast iteration and contact sheets.
   - `standard`: DPR 1.5, `1024px` shadows, full ink + lens + bloom + grade.
   - `production`: DPR 2.0, `2048px` shadows, full post stack + subtle film grain.
6. **No Heavy Full-Screen Duplicate Passes**: `InkPass`, `LensBlur`, `BloomEffect`, `ToneMapping(NEUTRAL)`, `GradeEffect`, and `GrainEffect` run inside a single `EffectComposer` with `multisampling={0}` (`antialias: false` on renderer). Never stack secondary `EffectComposer` pipelines inside scene modules.
