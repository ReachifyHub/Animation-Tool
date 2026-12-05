import * as THREE from "three";
import {
  buildVisualBeats,
  beatsToShots,
  buildCueSheetFromBeats,
  evaluateCameraPreset,
  SkyRig,
  ParticleEmitter,
  createCharacter3D,
  addGridFloor,
  applyStyleShader,
  NOINK,
  type ProjectDefinition,
  type SceneController,
} from "@engine/index";
import { buildLabFacility, buildForceArrow } from "@assets/index";
import type { TemplateProjectInput } from "./engineering-explainer";

export function createScientificVisualizationProject(
  input: TemplateProjectInput
): ProjectDefinition {
  const fps = input.fps ?? 30;
  const width = input.width ?? 1080;
  const height = input.height ?? 1920;
  const style = input.style ?? "clean-cel";
  const light = input.light ?? "blueprint";

  const lastEnd = input.words.length > 0 ? input.words[input.words.length - 1].end : 12;
  const totalFrames = Math.max(90, Math.ceil((lastEnd + 0.6) * fps));
  const beats = buildVisualBeats(input.words, fps);
  const shots = beatsToShots(beats, totalFrames, {
    defaultLight: light,
    cameraPresets: ["orbit-reveal", "hero-three-quarter", "top-down-schematic", "detail-close-up"],
  });
  const audioCues = buildCueSheetFromBeats(beats, { musicSrc: input.musicSrc, totalFrames });

  const createScene = (): SceneController => {
    let sky: SkyRig | null = null;
    let particles: ParticleEmitter | null = null;
    let orbitals: THREE.Mesh[] = [];
    let scientist: ReturnType<typeof createCharacter3D> | null = null;

    return {
      init(scene, rm) {
        const resMgr = rm as unknown as import("@engine/core/ResourceManager").ResourceManager;
        sky = new SkyRig(resMgr, scene);
        sky.applyLight(light);

        addGridFloor(resMgr, scene, 120, "#38bdf8", 30);

        const core = new THREE.Mesh(
          resMgr.trackGeometry(new THREE.SphereGeometry(1.1, 24, 18)),
          resMgr.trackMaterial(applyStyleShader(new THREE.MeshLambertMaterial({ color: "#38bdf8" }), style, 0.35))
        );
        core.position.set(0, 3.2, 0);
        scene.add(core);

        orbitals = [0, 1, 2].map((i) => {
          const orb = new THREE.Mesh(
            resMgr.trackGeometry(new THREE.SphereGeometry(0.42, 16, 12)),
            resMgr.trackMaterial(
              applyStyleShader(
                new THREE.MeshLambertMaterial({ color: ["#f59e0b", "#10b981", "#f43f5e"][i] }),
                style
              )
            )
          );
          scene.add(orb);
          return orb;
        });

        const ring = new THREE.Mesh(
          resMgr.trackGeometry(new THREE.TorusGeometry(3.2, 0.05, 8, 48)),
          resMgr.trackMaterial(new THREE.MeshBasicMaterial({ color: "#7dd3fc" }))
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 3.2, 0);
        scene.add(ring);

        const lab = buildLabFacility(resMgr, style);
        lab.position.set(-14, 0, -24);
        scene.add(lab);

        const vec = buildForceArrow(resMgr, "#38bdf8", 2.0, style);
        vec.position.set(0, 4.5, 0);
        scene.add(vec);

        scientist = createCharacter3D(resMgr, { role: "scientist", hasGlasses: true });
        scientist.root.position.set(-3.8, 0, -4.5);
        scientist.root.rotation.y = 0.65;
        scene.add(scientist.root);

        particles = new ParticleEmitter(resMgr, scene, {
          kind: "bubbles",
          origin: [0, 3.2, 0],
          count: 54,
          color: "#7dd3fc",
          size: 0.1,
          speed: 1.2,
          spread: [5, 4, 5],
          loopSec: 2.2,
        });
      },

      update(ctx, camera, scene) {
        const target: [number, number, number] = [0, 3.0, 0];
        const cam = evaluateCameraPreset(
          ctx.shot.cameraPreset ?? "orbit-reveal",
          target,
          ctx.frame,
          ctx.shot.startFrame,
          Math.max(1, ctx.shot.endFrame - ctx.shot.startFrame),
          10
        );
        camera.position.set(...cam.pos);
        camera.lookAt(...cam.look);
        camera.rotateZ(cam.roll);
        camera.fov = cam.fov;
        camera.updateProjectionMatrix();
        camera.layers.enable(NOINK);

        sky?.update(ctx.shot.light, camera, scene);

        orbitals.forEach((orb, idx) => {
          const a = ctx.time * (1.2 + idx * 0.45) + (idx * Math.PI * 2) / 3;
          orb.position.set(Math.cos(a) * 3.2, 3.2 + Math.sin(a * 2) * 0.65, Math.sin(a) * 3.2);
        });
        scientist?.pose("talk", ctx.time, Math.sin(ctx.time * 8));
        particles?.update(ctx.time, true);

        return { focus: target, grade: ctx.shot.light };
      },

      dispose() {
        sky = null;
        particles = null;
        orbitals = [];
        scientist = null;
      },
    };
  };

  return {
    id: input.id,
    title: input.title,
    description: input.description,
    templateCategory: "scientific-visualization",
    fps,
    width,
    height,
    durationInFrames: totalFrames,
    defaultStyle: style,
    defaultLight: light,
    voiceover: { audioSrc: input.voiceoverSrc, words: input.words, authoritativeDurationSec: lastEnd },
    beats,
    shots,
    audioCues,
    assetIds: ["char3d-scientist", "bldg-lab-facility", "fx-instanced-particles"],
    createScene,
  };
}
