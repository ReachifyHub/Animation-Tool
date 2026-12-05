import * as THREE from "three";
import {
  buildVisualBeats,
  beatsToShots,
  buildCueSheetFromBeats,
  evaluateCameraPreset,
  SkyRig,
  WaterRig,
  createGroundPlane,
  grassHD,
  cobbleHD,
  applyStyleShader,
  NOINK,
  type ProjectDefinition,
  type SceneController,
} from "@engine/index";
import {
  buildArchBridge,
  buildGabledHouse,
  buildChurchBuilding,
  buildMarketStall,
  buildLanternPost,
  buildStandaloneTree,
} from "@assets/index";
import type { TemplateProjectInput } from "./engineering-explainer";

export function createHistoricalReconstructionProject(
  input: TemplateProjectInput
): ProjectDefinition {
  const fps = input.fps ?? 30;
  const width = input.width ?? 1080;
  const height = input.height ?? 1920;
  const style = input.style ?? "cartoon-3d-ink";
  const light = input.light ?? "golden";

  const lastEnd = input.words.length > 0 ? input.words[input.words.length - 1].end : 12;
  const totalFrames = Math.max(90, Math.ceil((lastEnd + 0.6) * fps));
  const beats = buildVisualBeats(input.words, fps);
  const shots = beatsToShots(beats, totalFrames, {
    defaultLight: light,
    cameraPresets: ["establishing-wide", "hero-three-quarter", "low-angle-dramatic", "slow-push-in"],
  });
  const audioCues = buildCueSheetFromBeats(beats, { musicSrc: input.musicSrc, totalFrames });

  const createScene = (): SceneController => {
    let sky: SkyRig | null = null;
    let water: WaterRig | null = null;

    return {
      init(scene, rm) {
        const resMgr = rm as unknown as import("@engine/core/ResourceManager").ResourceManager;
        sky = new SkyRig(resMgr, scene);
        sky.applyLight(light);

        const grass = grassHD(resMgr);
        grass.repeat.set(24, 24);
        const grassM = resMgr.trackMaterial(applyStyleShader(new THREE.MeshLambertMaterial({ map: grass }), style));
        scene.add(createGroundPlane(resMgr, 180, 180, grassM, 0, 24, 24));

        const cob = cobbleHD(resMgr);
        cob.repeat.set(2, 16);
        const cobM = resMgr.trackMaterial(applyStyleShader(new THREE.MeshLambertMaterial({ map: cob }), style));
        scene.add(createGroundPlane(resMgr, 6, 80, cobM, 0.02, 2, 16));

        water = new WaterRig(resMgr, scene, { x0: -90, x1: 90, z0: -9, z1: 9, y: 0.04 });

        const bridge = buildArchBridge(resMgr, 22, 5.2, style);
        bridge.position.set(0, 0, 0);
        scene.add(bridge);

        const h1 = buildGabledHouse(resMgr, { wallColor: "#efe4d2", roofColor: "#b85042", style });
        h1.position.set(-10, 0, -18);
        const h2 = buildGabledHouse(resMgr, { wallColor: "#e6d8be", roofColor: "#7c4f3a", style });
        h2.position.set(10, 0, -20);
        const church = buildChurchBuilding(resMgr, style);
        church.position.set(-18, 0, -34);
        const stall = buildMarketStall(resMgr, "#d9534f", style);
        stall.position.set(6, 0, -14);
        const lamp = buildLanternPost(resMgr, 3, style);
        lamp.position.set(-3.5, 0, -12);
        const tree = buildStandaloneTree(resMgr, "round", 7, 42);
        tree.position.set(14, 0, -10);

        scene.add(h1, h2, church, stall, lamp, tree);
      },

      update(ctx, camera, scene) {
        const target: [number, number, number] = [0, 3.5, -10];
        const cam = evaluateCameraPreset(
          ctx.shot.cameraPreset ?? "establishing-wide",
          target,
          ctx.frame,
          ctx.shot.startFrame,
          Math.max(1, ctx.shot.endFrame - ctx.shot.startFrame),
          13
        );
        camera.position.set(...cam.pos);
        camera.lookAt(...cam.look);
        camera.rotateZ(cam.roll);
        camera.fov = cam.fov;
        camera.updateProjectionMatrix();
        camera.layers.enable(NOINK);

        sky?.update(ctx.shot.light, camera, scene);
        water?.update(ctx.shot.light === "golden" ? "golden" : "day", ctx.time);
        return { focus: target, grade: ctx.shot.light };
      },

      dispose() {
        sky = null;
        water = null;
      },
    };
  };

  return {
    id: input.id,
    title: input.title,
    description: input.description,
    templateCategory: "historical-reconstruction",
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
    assetIds: ["infra-arch-bridge", "bldg-gabled-house", "bldg-church", "city-market-stall"],
    createScene,
  };
}
