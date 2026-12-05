# Asset Library & Reuse Guide

All production 3D/2D geometries, materials, lights, cameras, particle rigs, transitions, music beds, and SFX are centralized under `src/assets/` and documented in `/ASSET_CATALOGUE.md`.

## Rules of Asset Usage
1. **Reuse First**: Search `/ASSET_CATALOGUE.md` or the Studio UI Assets tab before writing custom Three.js builders.
2. **Track Every Used Asset**: Include the IDs of all assets used in `project.assetIds` so `validateProjectManifest()` verifies dependencies.
3. **Never Use Reference Artifacts**: `references/frames/*.jpg` and `references/sheets/*.jpg` are archival style-study images only. Never load or copy them into `src/` or `public/`.
4. **Preserve Licensing**: MIT attributions (`ReachifyHub Studio` / `Original Studio Asset`) are embedded in `ASSET_CATALOGUE.md` and `/LICENSE`. Do not strip license notices.

## 18+ Reusable Categories
- **Characters**: `characters-2d` (`actor2D`), `characters-3d` (`createCharacter3D` across 6 roles), `human-animations` (8 deterministic actions).
- **Environments & Architecture**: `buildings` (house, apartment, church, windmill, modern tower), `streets-cities` (street block, streetlight, bench, hydrant, bollard, market stall), `construction-sites` (tower crane, scaffolding, barrier), `factories-industrial` (factory building, storage silo, warehouse rack), `roads-bridges-tunnels` (road segment, girder/arch/suspension bridges, tunnel portal).
- **Machinery, Props & Nature**: `vehicles-machinery` (sedan, truck, excavator, cart, canoe), `mechanical-components` (gear, piston, truss beam, force vector arrow), `furniture-objects` (desk, lab table, monitor, clipboard), `trees-vegetation` (`TreesVegFactory`, flower cluster, lily pad, water rig).
- **Look, Motion & Audio**: `textures-materials` (`paint.ts`, `shade.ts`, `cardshade.ts`), `lighting-presets` (`lights.ts`, `grade.ts`), `camera-presets` (`presets.ts`, `timeline.ts`), `particle-effects` (`particles.ts`, comic callouts), `scene-transitions` (`transitions.ts`), `sound-effects` (`/public/assets/audio/sfx/*.wav`), `background-music` (`/public/assets/audio/music/*.wav`).
