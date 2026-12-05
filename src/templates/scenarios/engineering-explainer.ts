import * as THREE from "three";
import {
  buildVisualBeats,
  beatsToShots,
  buildCueSheetFromBeats,
  createCharacter3D,
  evaluateCameraPreset,
  SkyRig,
  ParticleEmitter,
  addGridFloor,
  createGroundPlane,
  blueprintGridHD,
  concreteHD,
  applyStyleShader,
  NOINK,
  type LightPresetId,
  type ProjectDefinition,
  type SceneController,
  type StylePresetId,
  type WordTimestamp,
} from "@engine/index";
import {
  buildBridgeSpan,
  buildForceArrow,
  buildGearWheel,
  buildRoadSegment,
} from "@assets/index";

export interface TemplateProjectInput {
  id: string;
  title: string;
  description: string;
  words: WordTimestamp[];
  voiceoverSrc?: string;
  musicSrc?: string;
  fps?: number;
  width?: number;
  height?: number;
  style?: StylePresetId;
  light?: LightPresetId;
}

export function createEngineeringExplainerProject(
  input: TemplateProjectInput
): ProjectDefinition {
  const fps = input.fps ?? 30;
  const width = input.width ?? 1080;
  const height = input.height ?? 1920;
  const style: StylePresetId = input.style ?? "cartoon-3d-ink";
  const light: LightPresetId = input.light ?? "day";

  const lastEnd =
    input.words.length > 0 ? input.words[input.words.length - 1].end : 12;
  const totalFrames = Math.max(90, Math.ceil((lastEnd + 0.6) * fps));
  const beats = buildVisualBeats(input.words, fps);
  const shots = beatsToShots(beats, totalFrames, {
    defaultLight: light,
    cameraPresets: [
      "establishing-wide",
      "hero-three-quarter",
      "detail-close-up",
      "low-angle-dramatic",
      "orbit-reveal",
    ],
  });
  const audioCues = buildCueSheetFromBeats(beats, {
    musicSrc: input.musicSrc,
    musicVolume: 0.3,
    totalFrames,
    includeTransitionWhooshes: true,
  });

  const createScene = (): SceneController => {
    let sky: SkyRig | null = null;
    let particles: ParticleEmitter | null = null;
    let engineer: ReturnType<typeof createCharacter3D> | null = null;
    let gear: THREE.Group | null = null;
    let arrows: THREE.Group[] = [];
    let deckLoadBar: THREE.Mesh | null = null;

    return {
      init(scene, rm) {
        const resMgr = rm as unknown as import("@engine/core/ResourceManager").ResourceManager;
        sky = new SkyRig(resMgr, scene);
        sky.applyLight(light);

        const groundTex =
          style === "blueprint-cad" ? blueprintGridHD(resMgr) : concreteHD(resMgr);
        groundTex.repeat.set(14, 14);
        const groundM = resMgr.trackMaterial(
          applyStyleShader(new THREE.MeshLambertMaterial({ map: groundTex }), style)
        );
        scene.add(createGroundPlane(resMgr, 180, 180, groundM, 0, 14, 14));
        if (style === "blueprint-cad") addGridFloor(resMgr, scene, 120, "#38bdf8", 30);

        const road = buildRoadSegment(resMgr, 44, 6.2, style);
        road.position.set(0, 0.02, 0);
        scene.add(road);

        const span = buildBridgeSpan(resMgr, 26, 5.4, style);
        span.position.set(0, 1.4, 0);
        scene.add(span);

        // Engineering force arrows
        const arrowSpecs: Array<{ pos: [number, number, number]; col: string; rotZ: number }> = [
          { pos: [0, 3.2, 0], col: "#ef4444", rotZ: Math.PI },
          { pos: [-2.6, 5.4, -4.5], col: "#3b82f6", rotZ: 0 },
          { pos: [2.6, 5.4, 4.5], col: "#3b82f6", rotZ: 0 },
          { pos: [0, 8.6, -8.3], col: "#f59e0b", rotZ: Math.PI },
          { pos: [0, 8.6, 8.3], col: "#f59e0b", rotZ: Math.PI },
        ];
        arrows = arrowSpecs.map((spec) => {
          const a = buildForceArrow(resMgr, spec.col, 2.2, style);
          a.position.set(...spec.pos);
          a.rotation.z = spec.rotZ;
          scene.add(a);
          return a;
        });

        // Tension load indicator bar
        deckLoadBar = new THREE.Mesh(
          resMgr.trackGeometry(new THREE.BoxGeometry(4.6, 0.24, 16)),
          resMgr.trackMaterial(
            applyStyleShader(
              new THREE.MeshLambertMaterial({ color: "#f97316", transparent: true, opacity: 0.72 }),
              style
            )
          )
        );
        deckLoadBar.position.set(0, 1.85, 0);
        scene.add(deckLoadBar);

        gear = buildGearWheel(resMgr, 1.4, 12, "#64748b", style);
        gear.position.set(5.2, 2.2, -5.5);
        scene.add(gear);

        engineer = createCharacter3D(resMgr, {
          role: "engineer",
          variant: 0,
          hasGlasses: false,
        });
        engineer.root.position.set(2.3, 1.52, -4.6);
        engineer.root.rotation.y = 0.45;
        scene.add(engineer.root);

        particles = new ParticleEmitter(resMgr, scene, {
          kind: "sparks",
          origin: [0, 3.6, 0],
          count: 40,
          color: "#fbbf24",
          size: 0.14,
          speed: 1.4,
          spread: [4, 4, 4],
          loopSec: 1.6,
        });
      },

      update(ctx, camera, scene) {
        const presetId = ctx.shot.cameraPreset ?? "hero-three-quarter";
        const target: [number, number, number] = [0.6, 2.5, -2.5];
        const cam = evaluateCameraPreset(
          presetId,
          target,
          ctx.frame,
          ctx.shot.startFrame,
          Math.max(1, ctx.shot.endFrame - ctx.shot.startFrame),
          13
        );
        camera.position.set(...cam.pos);
        camera.up.set(0, 1, 0);
        camera.lookAt(...cam.look);
        camera.rotateZ(cam.roll);
        camera.fov = cam.fov;
        camera.updateProjectionMatrix();
        camera.layers.enable(NOINK);

        sky?.update(ctx.shot.light, camera, scene);

        if (engineer) {
          const isForce = ctx.beat?.tags.includes("physics") || ctx.beat?.tags.includes("structure");
          engineer.pose(isForce ? "point" : "talk", ctx.time * 0.9, Math.sin(ctx.time * 9));
        }
        if (gear) {
          gear.rotation.z = ctx.time * 1.4;
        }
        const pulse = 1 + 0.16 * Math.sin(ctx.time * 4.2);
        arrows.forEach((a, i) => {
          a.scale.setScalar(1 + 0.12 * Math.sin(ctx.time * 4.5 + i));
        });
        if (deckLoadBar) {
          deckLoadBar.scale.x = 0.92 + 0.08 * pulse;
        }
        particles?.update(ctx.time, true);

        return { focus: target, dofBlur: ctx.shot.cameraPreset === "detail-close-up" ? 8 : 0, grade: ctx.shot.light };
      },

      dispose() {
        sky = null;
        particles = null;
        engineer = null;
        gear = null;
        arrows = [];
        deckLoadBar = null;
      },
    };
  };

  return {
    id: input.id,
    title: input.title,
    description: input.description,
    templateCategory: "engineering-explainer",
    fps,
    width,
    height,
    durationInFrames: totalFrames,
    defaultStyle: style,
    defaultLight: light,
    voiceover: {
      audioSrc: input.voiceoverSrc,
      words: input.words,
      authoritativeDurationSec: lastEnd,
    },
    beats,
    shots,
    audioCues,
    assetIds: [
      "infra-bridge-span",
      "mech-force-arrow",
      "mech-gear-wheel",
      "char3d-engineer",
      "fx-instanced-particles",
    ],
    createScene,
  };
}
