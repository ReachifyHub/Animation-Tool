# Studio Asset Catalogue

All assets below are original procedural TypeScript/WebGL/WAV builders or MIT derivatives of the repository's original `templates/bridge` implementation. All legacy missing external GLB dependencies (`flower_*`, `grass*`, `lily_large`, `lantern`, `cart`, `stall*`, `windmill`, `canoe`) are replaced with zero-dependency procedural 3D builders registered in `ResourceManager`.

> **Important**: `references/frames/` and `references/sheets/` are visual reference lookbooks only and are **never** production assets.

## Summary by Category

| Category | Asset IDs | Source Module |
| --- | --- | --- |
| 2D Characters | `char2d-soldier`, `char2d-engineer`, `char2d-scientist`, `char2d-citizen` | `src/engine/characters/toon.ts` |
| 3D Characters | `char3d-engineer`, `char3d-worker`, `char3d-scientist` | `src/engine/characters/Character3D.ts` |
| Human Animations | `char3d-human-animations` (idle, walk, talk, point, work, wave, cheer, sit) | `src/engine/characters/Character3D.ts` |
| Buildings & Architecture | `bldg-gabled-house`, `bldg-church`, `bldg-apartment-block`, `bldg-lab-facility`, `bldg-windmill` | `src/assets/builders/architecture.ts` |
| Streets & Cities | `city-road-segment`, `city-intersection`, `city-streetlight`, `city-market-stall` | `src/assets/builders/infrastructure.ts`, `architecture.ts` |
| Construction Sites | `const-tower-crane`, `const-scaffolding`, `const-safety-barrier` | `src/assets/builders/industrial.ts` |
| Factories & Industrial | `ind-factory-hall` | `src/assets/builders/architecture.ts` |
| Roads, Bridges, Tunnels | `infra-bridge-span`, `infra-arch-bridge`, `infra-tunnel-portal`, `infra-rail-track` | `src/assets/builders/infrastructure.ts` |
| Vehicles & Machinery | `veh-sedan-car`, `veh-excavator`, `veh-hand-cart`, `veh-canoe` | `src/assets/builders/industrial.ts` |
| Mechanical Components | `mech-gear-wheel`, `mech-piston-assembly`, `mech-force-arrow` | `src/assets/builders/industrial.ts` |
| Furniture & Everyday Objects | `furn-park-bench`, `furn-lantern-post`, `furn-office-desk` | `src/assets/builders/propsAndNature.ts` |
| Trees, Vegetation & Nature | `nat-trees-veg-factory`, `nat-flower-cluster`, `nat-grass-clump`, `nat-lily-pad`, `nat-water-rig` | `src/engine/world/build.ts`, `propsAndNature.ts`, `water.ts` |
| Textures & Materials | `tex-procedural-suite`, `mat-twotone-shader` | `src/engine/world/paint.ts`, `src/engine/render/shade.ts` |
| Lighting Presets | `light-7-presets` (`day`, `golden`, `night`, `overcast`, `indoor`, `studio`, `blueprint`) | `src/engine/render/lights.ts`, `grade.ts` |
| Camera Presets | `cam-9-presets` (`establishing-wide`, `hero-three-quarter`, `orbit-reveal`, etc.) | `src/engine/camera/presets.ts`, `timeline.ts` |
| Particle Effects | `fx-instanced-particles`, `fx-2d-comic-callouts` | `src/engine/world/particles.ts`, `src/engine/characters/toon.ts` |
| Scene Transitions | `trans-6-modes` (`cut`, `crossfade`, `flash`, `wipe`, `iris`, `blur-pulse`) | `src/engine/world/transitions.ts` |
| Sound Effects | `sfx-12-procedural` (`footstep`, `hammer`, `snap`, `splash`, `whoosh`, `creak`, `hum`, `alarm`, `chime`, `drum`, `spark`, `transition`) | `src/engine/audio/WavSynth.ts` |
| Background Music | `music-5-beds` (`march`, `warm`, `suspense`, `explainer`, `blueprint`) | `src/engine/audio/WavSynth.ts` |

## Licensing & Attribution
- Original Studio Code & Procedural Builders: **MIT License** (`LICENSE`).
- Derivative 2D Toon/Shader/Water/Town Architecture: **MIT License** (ReachifyHub / `claude-animated-shorts.-Forked`).
- Inspect `src/assets/catalogue.ts` programmatically or use the **Asset Browser** tab in the Studio UI (`http://localhost:3000`) to filter by tag, inspect dependencies, and copy usage snippets.
