import * as THREE from "three";
import {
  buildVisualBeats,
  beatsToShots,
  buildCueSheetFromBeats,
  evaluateCameraPreset,
  SkyRig,
  createGroundPlane,
  brushedMetalHD,
  applyStyleShader,
  NOINK,
  type ProjectDefinition,
  type SceneController,
} from "@engine/index";
import { buildGearWheel, buildPistonAssembly, buildForceArrow } from "@assets/index";
import type { TemplateProjectInput } from "./engineering-explainer";

export function createMechanicalProductProject(
  input: TemplateProjectInput
): ProjectDefinition {
  const fps = input.fps ?? 30;
  const width = input.width ?? 1080;
  const height = input.height ?? 1920;
  const style = input.style ?? "cartoon-3d-ink";
  const light = input.light ?? "studio";

  const lastEnd =
    input.words.length > 0 ? input.words[input.words.length - 1].end : 12;
  const totalFrames = Math.max(90, Math.ceil((lastEnd + 0.6) * fps));
  const beats = buildVisualBeats(input.words, fps);
  const shots = beatsToShots(beats, totalFrames, {
    defaultLight: light,
    cameraPresets: ["hero-three-quarter", "orbit-reveal", "detail-close-up", "slow-push-in"],
  });
  const audioCues = buildCueSheetFromBeats(beats, {
    musicSrc: input.musicSrc,
    totalFrames,
  });

  const createScene = (): SceneController => {
    let sky: SkyRig | null = null;
    let gears: THREE.Group[] = [];
    let piston: ReturnType<typeof buildPistonAssembly> | null = null;
    let torqueArrow: THREE.Group | null = null;

    return {
      init(scene, rm) {
        const resMgr = rm as unknown as import("@engine/core/ResourceManager").ResourceManager;
        sky = new SkyRig(resMgr, scene);
        sky.applyLight(light);

        const tex = brushedMetalHD(resMgr);
        tex.repeat.set(8, 8);
        const floorM = resMgr.trackMaterial(
          applyStyleShader(new THREE.MeshLambertMaterial({ map: tex, color: "#cbd5e1" }), style)
        );
        scene.add(createGroundPlane(resMgr, 90, 90, floorM, 0, 8, 8));

        const pedestal = new THREE.Mesh(
          resMgr.trackGeometry(new THREE.CylinderGeometry(4.2, 4.6, 0.8, 32)),
          resMgr.trackMaterial(applyStyleShader(new THREE.MeshLambertMaterial({ color: "#334155" }), style, 0.2))
        );
        pedestal.position.y = 0.4;
        pedestal.receiveShadow = true;
        scene.add(pedestal);

        const g1 = buildGearWheel(resMgr, 1.7, 14, "#3b82f6", style);
        g1.position.set(-1.35, 2.7, 0);
        const g2 = buildGearWheel(resMgr, 1.05, 9, "#f59e0b", style);
        g2.position.set(1.38, 2.7, 0);
        gears = [g1, g2];
        scene.add(g1, g2);

        piston = buildPistonAssembly(resMgr, style);
        piston.group.position.set(0, 0.8, -2.1);
        scene.add(piston.group);

        torqueArrow = buildForceArrow(resMgr, "#10b981", 1.8, style);
        torqueArrow.position.set(-1.35, 4.6, 0);
        torqueArrow.rotation.z = -Math.PI / 2;
        scene.add(torqueArrow);
      },

      update(ctx, camera, scene) {
        const target: [number, number, number] = [0, 2.5, -0.4];
        const cam = evaluateCameraPreset(
          ctx.shot.cameraPreset ?? "orbit-reveal",
          target,
          ctx.frame,
          ctx.shot.startFrame,
          Math.max(1, ctx.shot.endFrame - ctx.shot.startFrame),
          9
        );
        camera.position.set(...cam.pos);
        camera.lookAt(...cam.look);
        camera.rotateZ(cam.roll);
        camera.fov = cam.fov;
        camera.updateProjectionMatrix();
        camera.layers.enable(NOINK);

        sky?.update(ctx.shot.light, camera, scene);

        if (gears.length === 2) {
          gears[0].rotation.z = ctx.time * 1.4;
          gears[1].rotation.z = -ctx.time * (14 / 9) * 1.4 + 0.18;
        }
        if (piston) {
          const stroke = Math.sin(ctx.time * 3.5) * 0.48;
          piston.rod.position.y = 1.65 + stroke;
          piston.head.position.y = 2.35 + stroke;
        }
        if (torqueArrow) {
          torqueArrow.position.x = -1.35 + Math.sin(ctx.time * 3) * 0.18;
        }
        return { focus: target, dofBlur: 6, grade: ctx.shot.light };
      },

      dispose() {
        sky = null;
        gears = [];
        piston = null;
        torqueArrow = null;
      },
    };
  };

  return {
    id: input.id,
    title: input.title,
    description: input.description,
    templateCategory: "mechanical-product",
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
    assetIds: ["mech-gear-wheel", "mech-piston-assembly", "mech-force-arrow"],
    createScene,
  };
}
