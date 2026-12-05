import * as THREE from "three";
import {
  buildVisualBeats,
  beatsToShots,
  buildCueSheetFromBeats,
  evaluateCameraPreset,
  SkyRig,
  createCharacter3D,
  createGroundPlane,
  cobbleHD,
  applyStyleShader,
  NOINK,
  type ProjectDefinition,
  type SceneController,
} from "@engine/index";
import {
  buildApartmentBlock,
  buildRoadSegment,
  buildStreetlight,
  buildParkBench,
  buildSedanCar,
} from "@assets/index";
import type { TemplateProjectInput } from "./engineering-explainer";

export function createCinematicStorytellingProject(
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
    cameraPresets: ["over-the-shoulder", "hero-three-quarter", "slow-push-in", "establishing-wide"],
  });
  const audioCues = buildCueSheetFromBeats(beats, { musicSrc: input.musicSrc, totalFrames });

  const createScene = (): SceneController => {
    let sky: SkyRig | null = null;
    let hero: ReturnType<typeof createCharacter3D> | null = null;
    let car: THREE.Group | null = null;

    return {
      init(scene, rm) {
        const resMgr = rm as unknown as import("@engine/core/ResourceManager").ResourceManager;
        sky = new SkyRig(resMgr, scene);
        sky.applyLight(light);

        const cob = cobbleHD(resMgr);
        cob.repeat.set(16, 16);
        const groundM = resMgr.trackMaterial(applyStyleShader(new THREE.MeshLambertMaterial({ map: cob }), style));
        scene.add(createGroundPlane(resMgr, 160, 160, groundM, 0, 16, 16));

        const road = buildRoadSegment(resMgr, 56, 7.5, style);
        road.position.set(0, 0.02, 0);
        scene.add(road);

        const b1 = buildApartmentBlock(resMgr, 4, style);
        b1.position.set(-10.5, 0, -12);
        const b2 = buildApartmentBlock(resMgr, 3, style);
        b2.position.set(10.5, 0, -18);
        scene.add(b1, b2);

        for (const z of [-14, 0, 14]) {
          const lamp = buildStreetlight(resMgr, 5.2, light === "night" || light === "golden", style);
          lamp.position.set(4.5, 0, z);
          scene.add(lamp);
        }

        const bench = buildParkBench(resMgr, style);
        bench.position.set(-4.8, 0, -4);
        bench.rotation.y = Math.PI / 2;
        scene.add(bench);

        car = buildSedanCar(resMgr, "#0ea5e9", style);
        car.position.set(1.8, 0.16, 18);
        scene.add(car);

        hero = createCharacter3D(resMgr, { role: "citizen", variant: 1 });
        hero.root.position.set(-4.6, 0, -1);
        hero.root.rotation.y = 0.25;
        scene.add(hero.root);
      },

      update(ctx, camera, scene) {
        const target: [number, number, number] = [-2.6, 1.8, -2];
        const cam = evaluateCameraPreset(
          ctx.shot.cameraPreset ?? "over-the-shoulder",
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

        if (hero) {
          hero.pose(ctx.shot.id === 1 ? "walk" : "talk", ctx.time);
        }
        if (car) {
          car.position.z = 22 - ((ctx.time * 7) % 48);
        }
        return { focus: target, dofBlur: 7, grade: ctx.shot.light };
      },

      dispose() {
        sky = null;
        hero = null;
        car = null;
      },
    };
  };

  return {
    id: input.id,
    title: input.title,
    description: input.description,
    templateCategory: "cinematic-storytelling",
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
    assetIds: ["char3d-engineer", "bldg-apartment-block", "city-streetlight", "veh-sedan-car"],
    createScene,
  };
}
