import type { CamState, V3 } from "../core/types";
import { dolly, glide, pushK } from "./timeline";

export type CameraPresetId =
  | "establishing"
  | "mediumShot"
  | "closeUp"
  | "lowHero"
  | "highOverview"
  | "trackingSide"
  | "orbital"
  | "cranePullOut"
  | "overShoulder";

export interface CameraPresetMeta {
  id: CameraPresetId;
  name: string;
  description: string;
  recommendedFov: number;
  typicalDofBlur: number;
  tags: string[];
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPresetMeta> = {
  establishing: {
    id: "establishing",
    name: "Establishing Push",
    description: "Wide elevated 3/4 view with slow continuous 0.2%/f push-in and deep focus.",
    recommendedFov: 44,
    typicalDofBlur: 0,
    tags: ["wide", "establishing", "sharp"],
  },
  mediumShot: {
    id: "mediumShot",
    name: "Medium Character Shot",
    description: "Eye-level medium framing with subtle push and moderate background bokeh.",
    recommendedFov: 38,
    typicalDofBlur: 10,
    tags: ["character", "narration", "medium"],
  },
  closeUp: {
    id: "closeUp",
    name: "Detail Close-Up",
    description: "Tight detail insert on a mechanism, face, or focal object with strong shallow DOF.",
    recommendedFov: 34,
    typicalDofBlur: 14,
    tags: ["insert", "detail", "mechanical"],
  },
  lowHero: {
    id: "lowHero",
    name: "Low Heroic Angle",
    description: "Low-angle upward gaze amplifying scale of structures or characters.",
    recommendedFov: 42,
    typicalDofBlur: 6,
    tags: ["hero", "architecture", "dramatic"],
  },
  highOverview: {
    id: "highOverview",
    name: "High Technical Overview",
    description: "Steep isometric-feel overview ideal for layouts, traffic, and urban infrastructure.",
    recommendedFov: 42,
    typicalDofBlur: 0,
    tags: ["diagram", "city", "infrastructure"],
  },
  trackingSide: {
    id: "trackingSide",
    name: "Lateral Tracking Shot",
    description: "Parallel side-tracking move synchronized with a moving target.",
    recommendedFov: 40,
    typicalDofBlur: 4,
    tags: ["motion", "vehicle", "column"],
  },
  orbital: {
    id: "orbital",
    name: "Smooth Orbital Reveal",
    description: "Deterministic arc orbiting a focal subject at constant elevation.",
    recommendedFov: 40,
    typicalDofBlur: 8,
    tags: ["product", "mechanism", "reveal"],
  },
  cranePullOut: {
    id: "cranePullOut",
    name: "Quadratic Crane Pull-Out",
    description: "Sweeping curved crane rise pulling back from a detail to reveal full context.",
    recommendedFov: 44,
    typicalDofBlur: 0,
    tags: ["outro", "finale", "reveal"],
  },
  overShoulder: {
    id: "overShoulder",
    name: "Over-the-Shoulder",
    description: "Anchored behind foreground subject looking toward an environmental goal.",
    recommendedFov: 38,
    typicalDofBlur: 11,
    tags: ["story", "dialogue", "perspective"],
  },
};

const PRESET_ALIAS: Record<string, CameraPresetId> = {
  "establishing-wide": "establishing",
  "hero-three-quarter": "mediumShot",
  "detail-close-up": "closeUp",
  "low-angle-dramatic": "lowHero",
  "high-angle-aerial": "highOverview",
  "top-down-schematic": "highOverview",
  "orbit-reveal": "orbital",
  "slow-push-in": "establishing",
  "over-the-shoulder": "overShoulder",
};

export const evaluateCameraPreset = (
  preset: CameraPresetId | string,
  target: V3,
  frame: number,
  startFrame: number,
  durationFrames: number,
  radius = 10
): CamState => {
  const resolved: CameraPresetId =
    preset in CAMERA_PRESETS
      ? (preset as CameraPresetId)
      : (PRESET_ALIAS[preset] ?? "establishing");
  const localF = Math.max(0, frame - startFrame);
  const u = glide(localF / Math.max(1, durationFrames));
  const [tx, ty, tz] = target;

  switch (resolved) {
    case "establishing": {
      const shot = dolly(
        [tx + radius * 1.4, ty + radius * 0.65, tz - radius * 1.4],
        [tx, ty + 1.2, tz],
        pushK(frame, startFrame, 0.002),
        { fov: 44, roll: 0 }
      );
      return { pos: shot.pos, look: shot.look, fov: shot.fov ?? 44, roll: 0 };
    }
    case "mediumShot": {
      const shot = dolly(
        [tx + radius * 0.25, ty + 1.65, tz - radius * 0.52],
        [tx, ty + 1.45, tz],
        pushK(frame, startFrame, 0.0024),
        { fov: 38, roll: 0 }
      );
      return { pos: shot.pos, look: shot.look, fov: shot.fov ?? 38, roll: 0 };
    }
    case "closeUp": {
      const shot = dolly(
        [tx + radius * 0.14, ty + 1.25, tz - radius * 0.28],
        [tx, ty + 1.0, tz],
        pushK(frame, startFrame, 0.003),
        { fov: 34, roll: 0 }
      );
      return { pos: shot.pos, look: shot.look, fov: shot.fov ?? 34, roll: 0 };
    }
    case "lowHero": {
      const shot = dolly(
        [tx - radius * 0.45, ty + 0.55, tz - radius * 0.72],
        [tx, ty + 2.4, tz],
        pushK(frame, startFrame, 0.002),
        { fov: 42, roll: -0.025 }
      );
      return { pos: shot.pos, look: shot.look, fov: shot.fov ?? 42, roll: -0.025 };
    }
    case "highOverview": {
      const shot = dolly(
        [tx + radius * 0.9, ty + radius * 1.25, tz - radius * 1.1],
        [tx, ty + 0.5, tz],
        pushK(frame, startFrame, 0.0018),
        { fov: 42, roll: 0 }
      );
      return { pos: shot.pos, look: shot.look, fov: shot.fov ?? 42, roll: 0 };
    }
    case "trackingSide": {
      const lead = (u - 0.5) * radius * 0.6;
      const shot = dolly(
        [tx + radius * 0.95, ty + 2.0, tz + lead],
        [tx, ty + 1.2, tz + lead],
        pushK(frame, startFrame, 0.0015),
        { fov: 40, roll: 0 }
      );
      return { pos: shot.pos, look: shot.look, fov: shot.fov ?? 40, roll: 0 };
    }
    case "orbital": {
      const angle = -Math.PI * 0.65 + u * Math.PI * 0.75;
      const r = radius * 0.85;
      return {
        pos: [tx + Math.cos(angle) * r, ty + radius * 0.36, tz + Math.sin(angle) * r],
        look: [tx, ty + 1.1, tz],
        fov: 40,
        roll: 0,
      };
    }
    case "cranePullOut": {
      const p0: V3 = [tx + radius * 0.35, ty + 1.8, tz - radius * 0.45];
      const c: V3 = [tx + radius * 0.95, ty + radius * 0.85, tz - radius * 1.05];
      const p1: V3 = [tx + radius * 1.45, ty + radius * 1.15, tz - radius * 1.75];
      const r = 1 - u;
      return {
        pos: [
          r * r * p0[0] + 2 * u * r * c[0] + u * u * p1[0],
          r * r * p0[1] + 2 * u * r * c[1] + u * u * p1[1],
          r * r * p0[2] + 2 * u * r * c[2] + u * u * p1[2],
        ],
        look: [tx, ty + 1.1 + u * 0.9, tz],
        fov: 38 + 6 * u,
        roll: 0,
      };
    }
    case "overShoulder": {
      const shot = dolly(
        [tx - radius * 0.25, ty + 1.7, tz - radius * 0.38],
        [tx + radius * 0.15, ty + 1.4, tz + radius * 0.35],
        pushK(frame, startFrame, 0.0016),
        { fov: 38, roll: 0 }
      );
      return { pos: shot.pos, look: shot.look, fov: shot.fov ?? 38, roll: 0 };
    }
  }
};
