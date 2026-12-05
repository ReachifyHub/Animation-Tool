import * as THREE from "three";
import {
  buildVisualBeats,
  beatsToShots,
  buildCueSheetFromBeats,
  evaluateCameraPreset,
  SkyRig,
  createGroundPlane,
  grassHD,
  applyStyleShader,
  NOINK,
  type ProjectDefinition,
  type SceneController,
} from "@engine/index";
import {
  buildBridgeSpan,
  buildRoadSegment,
  buildTunnelPortal,
  buildTowerCrane,
  buildExcavator,
  buildSafetyBarrier,
  buildSedanCar,
} from "@assets/index";
import type { TemplateProjectInput } from "./engineering-explainer";

export function createInfrastructureProject(
  input: TemplateProjectInput
): ProjectDefinition {
  const fps = input.fps ?? 30;
  const width = input.width ?? 1080;
  const height = input.height ?? 1920;
  const style = input.style ?? "cartoon-3d-ink";
  const light = input.light ?? "day";

  const lastEnd = input.words.length > 0 ? input.words[input.words.length - 1].end : 12;
  const totalFrames = Math.max(90, Math.ceil((lastEnd + 0.6) * fps));
  const beats = buildVisualBeats(input.words, fps);
  const shots = beatsToShots(beats, totalFrames, {
    defaultLight: light,
    cameraPresets: ["establishing-wide", "high-angle-aerial", "hero-three-quarter", "slow-push-in"],
  });
  const audioCues = buildCueSheetFromBeats(beats, { musicSrc: input.musicSrc, totalFrames });

  const createScene = (): SceneController => {
    let sky: SkyRig | null = null;
    let craneJib: THREE.Group | null = null;
    let car: THREE.Group | null = null;

    return {
      init(scene, rm) {
        const resMgr = rm as unknown as import("@engine/core/ResourceManager").ResourceManager;
        sky = new SkyRig(resMgr, scene);
        sky.applyLight(light);

        const grass = grassHD(resMgr);
        grass.repeat.set(30, 30);
        const floorM = resMgr.trackMaterial(
          applyStyleShader(new THREE.MeshLambertMaterial({ map: grass }), style)
        );
        scene.add(createGroundPlane(resMgr, 220, 220, floorM, 0, 30, 30));

        const r1 = buildRoadSegment(resMgr, 28, 7, style);
        r1.position.set(0, 0.02, 24);
        const r2 = buildRoadSegment(resMgr, 28, 7, style);
        r2.position.set(0, 0.02, -24);
        scene.add(r1, r2);

        const bridge = buildBridgeSpan(resMgr, 24, 6.4, style);
        bridge.position.set(0, 0.6, 0);
        scene.add(bridge);

        const tunnel = buildTunnelPortal(resMgr, 10, 6.2, 8, style);
        tunnel.position.set(0, 0, -40);
        scene.add(tunnel);

        const crane = buildTowerCrane(resMgr, 18, 13, style);
        crane.group.position.set(10, 0, -6);
        craneJib = crane.jib;
        scene.add(crane.group);

        const exc = buildExcavator(resMgr, style);
        exc.group.position.set(-8.5, 0, 12);
        exc.group.rotation.y = 0.6;
        scene.add(exc.group);

        const barrier = buildSafetyBarrier(resMgr, 3, style);
        barrier.position.set(5.5, 0, 15);
        scene.add(barrier);

        car = buildSedanCar(resMgr, "#2563eb", style);
        car.position.set(-1.6, 0.2, 20);
        scene.add(car);
      },

      update(ctx, camera, scene) {
        const target: [number, number, number] = [0, 3, -4];
        const cam = evaluateCameraPreset(
          ctx.shot.cameraPreset ?? "establishing-wide",
          target,
          ctx.frame,
          ctx.shot.startFrame,
          Math.max(1, ctx.shot.endFrame - ctx.shot.startFrame),
          14
        );
        camera.position.set(...cam.pos);
        camera.lookAt(...cam.look);
        camera.rotateZ(cam.roll);
        camera.fov = cam.fov;
        camera.updateProjectionMatrix();
        camera.layers.enable(NOINK);

        sky?.update(ctx.shot.light, camera, scene);

        if (craneJib) craneJib.rotation.y = Math.sin(ctx.time * 0.45) * 0.7;
        if (car) {
          car.position.z = 24 - ((ctx.time * 6) % 52);
          car.position.y = Math.abs(car.position.z) < 12 ? 0.88 : 0.22;
        }
        return { focus: target, grade: ctx.shot.light };
      },

      dispose() {
        sky = null;
        craneJib = null;
        car = null;
      },
    };
  };

  return {
    id: input.id,
    title: input.title,
    description: input.description,
    templateCategory: "infrastructure",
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
    assetIds: ["infra-bridge-span", "infra-tunnel-portal", "const-tower-crane", "veh-sedan-car"],
    createScene,
  };
}
