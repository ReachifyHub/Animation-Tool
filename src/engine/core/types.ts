import type * as THREE from "three";

export type V3 = [number, number, number];

export type QualityMode = "preview" | "standard" | "production";

export type StylePresetId =
  | "cartoon-3d-ink"
  | "clean-cel"
  | "realistic-lit"
  | "blueprint-cad";

export type LightPresetId =
  | "day"
  | "golden"
  | "night"
  | "overcast"
  | "indoor"
  | "studio"
  | "blueprint";

export type TransitionKind =
  | "cut"
  | "crossfade"
  | "flash"
  | "wipe"
  | "iris"
  | "blur-pulse";

export interface WordTimestamp {
  word: string;
  start: number;
  end: number;
  confidence?: number;
  speaker?: string;
}

export interface VisualBeat {
  id: string;
  index: number;
  start: number;
  end: number;
  startFrame: number;
  endFrame: number;
  text: string;
  words: WordTimestamp[];
  emphasisWords: string[];
  pauseAfterSec: number;
  isSentenceEnd: boolean;
  suggestedTransition: TransitionKind;
  reactionLeadFrame: number;
  tags: string[];
}

export interface CaptionChunk {
  id: string;
  startFrame: number;
  endFrame: number;
  text: string;
  words: WordTimestamp[];
}

export interface AudioCueEvent {
  id: string;
  frame: number;
  durationFrames?: number;
  src: string;
  volume?: number;
  fadeInFrames?: number;
  fadeOutFrames?: number;
  loop?: boolean;
  kind: "voice" | "music" | "sfx";
  label?: string;
}

export interface CamState {
  pos: V3;
  look: V3;
  fov: number;
  roll: number;
}

export type PartialCamShot = Partial<CamState> & { pos: V3; look: V3 };

export interface CamKey {
  f: number;
  dur?: number;
  cut?: boolean;
  s: (f: number) => PartialCamShot;
}

export interface DofKey {
  f: number;
  dur?: number;
  cInf: number;
  focus?: (f: number) => V3;
}

export interface ShotSpec {
  id: number;
  label: string;
  startFrame: number;
  endFrame: number;
  light: LightPresetId;
  style?: StylePresetId;
  transitionIn?: TransitionKind;
  transitionFrames?: number;
  flashFrames?: number;
  cameraPreset?: string;
  beatIds?: string[];
  tags?: string[];
}

export interface SceneUpdateContext {
  frame: number;
  time: number;
  fps: number;
  width: number;
  height: number;
  shot: ShotSpec;
  beat: VisualBeat | null;
  quality: QualityMode;
  style: StylePresetId;
  progress: number;
  shotProgress: number;
}

export interface SceneFrameOutput {
  focus?: V3;
  dofBlur?: number;
  grade?: LightPresetId;
  lookDir?: V3;
  fogColor?: string;
  fogNear?: number;
  fogFar?: number;
}

export interface SceneInitContext {
  quality: QualityMode;
  style: StylePresetId;
  fps: number;
  width: number;
  height: number;
}

export interface SceneController {
  init?: (
    scene: THREE.Scene,
    resources: {
      trackGeometry: <T extends THREE.BufferGeometry>(g: T) => T;
      trackMaterial: <T extends THREE.Material>(m: T) => T;
      trackTexture: <T extends THREE.Texture>(t: T) => T;
      ctex: (
        key: string,
        w: number,
        h: number,
        draw: (g: CanvasRenderingContext2D, r: () => number) => void
      ) => THREE.CanvasTexture;
    },
    ctx: SceneInitContext
  ) => Promise<void> | void;
  update: (
    ctx: SceneUpdateContext,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene
  ) => SceneFrameOutput | void;
  dispose: () => void;
}

export interface ProjectDefinition {
  id: string;
  title: string;
  description: string;
  templateCategory:
    | "engineering-explainer"
    | "mechanical-product"
    | "infrastructure"
    | "historical-reconstruction"
    | "scientific-visualization"
    | "what-if-scenario"
    | "cinematic-storytelling";
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  defaultStyle: StylePresetId;
  defaultLight: LightPresetId;
  voiceover?: {
    audioSrc?: string;
    words: WordTimestamp[];
    authoritativeDurationSec?: number;
  };
  beats: VisualBeat[];
  shots: ShotSpec[];
  audioCues: AudioCueEvent[];
  assetIds: string[];
  createScene: () => SceneController;
}
