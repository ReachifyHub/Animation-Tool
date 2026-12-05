import * as THREE from "three";
import {
  buildVisualBeats,
  beatsToShots,
  buildCueSheetFromBeats,
  evaluateCameraPreset,
  SkyRig,
  ParticleEmitter,
  createGroundPlane,
  grassHD,
  applyStyleShader,
  NOINK,
  type ProjectDefinition,
  type SceneController,
} from "@engine/index";
import { buildFactoryHall, buildGabledHouse, buildStandaloneTree } from "@assets/index";
import type { TemplateProjectInput } from "./engineering-explainer";

export function createWhatIfScenarioProject(
  input: TemplateProjectInput
): ProjectDefinition {
  const fps = input.fps ?? 30;
  const width = input.width ?? 1080;
  const height = input.height ?? 1920;
  const style = input.style ?? "cartoon-3d-ink";
  const light = input.light ?? "overcast";

  const lastEnd = input.words.length > 0 ? input.words[input.words.length - 1].end : 12;
  const totalFrames = Math.max(90, Math.ceil((lastEnd + 0.6) * fps));
  const beats = buildVisualBeats(input.words, fps);
  const shots = beatsToShots(beats, totalFrames, {
    defaultLight: light,
    cameraPresets: ["establishing-wide", "low-angle-dramatic", "high-angle-aerial", "orbit-reveal"],
  });
  const audioCues = buildCueSheetFromBeats(beats, { musicSrc: input.musicSrc, totalFrames });

  const createScene = (): SceneController => {
    let sky: SkyRig | null = null;
    let particles: ParticleEmitter | null = null;
    let monolith: THREE.Mesh | null = null;

    return {
      init(scene, rm) {
        const resMgr = rm as unknown as import("@engine/core/ResourceManager").ResourceManager;
        sky = new SkyRig(resMgr, scene);
        sky.applyLight(light);

        const grass = grassHD(resMgr);
        grass.repeat.set(25, 25);
        const floorM = resMgr.trackMaterial(applyStyleShader(new THREE.MeshLambertMaterial({ map: grass }), style));
        scene.add(createGroundPlane(resMgr, 180, 180, floorM, 0, 25, 25));

        const factory = buildFactoryHall(resMgr, { style });
        factory.position.set(-14, 0, -14);
        scene.add(factory);

        const house = buildGabledHouse(resMgr, { style });
        house.position.set(12, 0, -10);
        scene.add(house);

        const tree = buildStandaloneTree(resMgr, "tall", 7, 17);
        tree.position.set(7, 0, 4);
        scene.add(tree);

        monolith = new THREE.Mesh(
          resMgr.trackGeometry(new THREE.OctahedronGeometry(2.4, 0)),
          resMgr.trackMaterial(applyStyleShader(new THREE.MeshLambertMaterial({ color: "#f97316" }), style, 0.25))
        );
        monolith.position.set(0, 4, 0);
        monolith.castShadow = true;
        scene.add(monolith);

        particles = new ParticleEmitter(resMgr, scene, {
          kind: "sparks",
          origin: [0, 3.2, 0],
          count: 48,
          color: "#f97316",
          size: 0.16,
          speed: 1.8,
          spread: [6, 5, 6],
          loopSec: 1.5,
        });
      },

      update(ctx, camera, scene) {
        const target: [number, number, number] = [0, 3.2, 0];
        const cam = evaluateCameraPreset(
          ctx.shot.cameraPreset ?? "low-angle-dramatic",
          target,
          ctx.frame,
          ctx.shot.startFrame,
          Math.max(1, ctx.shot.endFrame - ctx.shot.startFrame),
          12
        );
        camera.position.set(...cam.pos);
        camera.lookAt(...cam.look);
        camera.rotateZ(cam.roll);
        camera.fov = cam.fov;
        camera.updateProjectionMatrix();
        camera.layers.enable(NOINK);

        sky?.update(ctx.shot.light, camera, scene);

        if (monolith) {
          monolith.rotation.y = ctx.time * 0.9;
          monolith.position.y = 3.6 + Math.sin(ctx.time * 2.2) * 0.8;
        }
        particles?.update(ctx.time, true);

        return { focus: target, grade: ctx.shot.light };
      },

      dispose() {
        sky = null;
        particles = null;
        monolith = null;
      },
    };
  };

  return {
    id: input.id,
    title: input.title,
    description: input.description,
    templateCategory: "what-if-scenario",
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
    assetIds: ["ind-factory-hall", "bldg-gabled-house", "fx-instanced-particles"],
    createScene,
  };
}
