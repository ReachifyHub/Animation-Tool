import type { LightPresetId, V3 } from "../core/types";

export interface LightPreset {
  az: number;
  el: number;
  sky: string;
  ground: string;
  hemiI: number;
  sunCol: string;
  sunI: number;
  bias: number;
  normalBias: number;
  lit: V3;
  shade: V3;
  lift: V3;
  lambert: number;
  sideK: number;
  term: number;
  fog: string;
  fogNear: number;
  fogFar: number;
  charTint: V3;
  charShade: number;
  charGrad: number;
  bodyGrad: number;
  sideTint: V3;
  actorShadow: boolean;
  sunDisc: string;
}

export interface SkyLook {
  sky: { c: string[]; e: number[] };
  cloud: { lit: string; mid: string; shade: string };
  water: {
    near: string;
    mid: string;
    far: string;
    crest: string;
    trough: string;
    glint: string;
    shade: V3;
  };
  bounce: V3;
  sat: number;
  showSunDisc: boolean;
}

export const LIGHTS: Record<LightPresetId, LightPreset> = {
  day: {
    az: -48,
    el: 42,
    sky: "#a4cbff",
    ground: "#5c4a82",
    hemiI: 1.0,
    sunCol: "#fff4dc",
    sunI: 2.3,
    bias: -0.0005,
    normalBias: 0.012,
    lit: [1.05, 1.01, 0.96],
    shade: [0.68, 0.72, 1.18],
    lift: [0.1, 0.14, 0.3],
    lambert: 0.45,
    sideK: 0.25,
    term: 0.03,
    fog: "#a8cef5",
    fogNear: 90,
    fogFar: 600,
    charTint: [1.0, 1.0, 1.0],
    charShade: 0.56,
    charGrad: 0.22,
    bodyGrad: 0.16,
    sideTint: [0.88, 0.93, 1.08],
    actorShadow: false,
    sunDisc: "#ffffff",
  },
  golden: {
    az: -55,
    el: 7,
    sky: "#9ab4ec",
    ground: "#7c5896",
    hemiI: 0.85,
    sunCol: "#ffa252",
    sunI: 3.1,
    bias: -0.0008,
    normalBias: 0.015,
    lit: [1.14, 0.89, 0.73],
    shade: [0.66, 0.56, 1.0],
    lift: [0.06, 0.05, 0.12],
    lambert: 0.5,
    sideK: 0.25,
    term: 0.03,
    fog: "#ebb999",
    fogNear: 60,
    fogFar: 620,
    charTint: [1.07, 0.89, 0.78],
    charShade: 0.48,
    charGrad: 0.24,
    bodyGrad: 0.16,
    sideTint: [1.16, 0.88, 0.75],
    actorShadow: true,
    sunDisc: "#ff9b52",
  },
  night: {
    az: -35,
    el: 26,
    sky: "#22345e",
    ground: "#181d34",
    hemiI: 0.65,
    sunCol: "#9dc2ff",
    sunI: 1.45,
    bias: -0.0006,
    normalBias: 0.014,
    lit: [0.76, 0.86, 1.12],
    shade: [0.34, 0.4, 0.72],
    lift: [0.04, 0.06, 0.14],
    lambert: 0.5,
    sideK: 0.3,
    term: 0.04,
    fog: "#253459",
    fogNear: 55,
    fogFar: 460,
    charTint: [0.8, 0.88, 1.1],
    charShade: 0.44,
    charGrad: 0.25,
    bodyGrad: 0.18,
    sideTint: [0.72, 0.82, 1.16],
    actorShadow: true,
    sunDisc: "#dbeaff",
  },
  overcast: {
    az: -25,
    el: 58,
    sky: "#c6d3e3",
    ground: "#6c768a",
    hemiI: 1.15,
    sunCol: "#e8eff7",
    sunI: 1.4,
    bias: -0.0005,
    normalBias: 0.01,
    lit: [0.96, 0.98, 1.02],
    shade: [0.72, 0.78, 0.94],
    lift: [0.14, 0.16, 0.2],
    lambert: 0.35,
    sideK: 0.18,
    term: 0.06,
    fog: "#c5d1e0",
    fogNear: 70,
    fogFar: 450,
    charTint: [0.96, 0.98, 1.02],
    charShade: 0.66,
    charGrad: 0.16,
    bodyGrad: 0.12,
    sideTint: [0.9, 0.94, 1.02],
    actorShadow: false,
    sunDisc: "#f2f6fb",
  },
  indoor: {
    az: 35,
    el: 52,
    sky: "#ffe7cc",
    ground: "#6a586b",
    hemiI: 1.05,
    sunCol: "#ffe6bd",
    sunI: 1.85,
    bias: -0.0005,
    normalBias: 0.01,
    lit: [1.06, 0.99, 0.91],
    shade: [0.64, 0.61, 0.86],
    lift: [0.1, 0.09, 0.15],
    lambert: 0.42,
    sideK: 0.2,
    term: 0.04,
    fog: "#d8c8b8",
    fogNear: 65,
    fogFar: 320,
    charTint: [1.02, 0.97, 0.91],
    charShade: 0.56,
    charGrad: 0.2,
    bodyGrad: 0.15,
    sideTint: [0.98, 0.92, 0.96],
    actorShadow: true,
    sunDisc: "#fff0d6",
  },
  studio: {
    az: -42,
    el: 48,
    sky: "#edf3fb",
    ground: "#8b96ab",
    hemiI: 1.15,
    sunCol: "#ffffff",
    sunI: 2.0,
    bias: -0.0004,
    normalBias: 0.01,
    lit: [1.03, 1.02, 1.0],
    shade: [0.74, 0.79, 0.96],
    lift: [0.14, 0.16, 0.21],
    lambert: 0.42,
    sideK: 0.22,
    term: 0.04,
    fog: "#dfe7f2",
    fogNear: 90,
    fogFar: 520,
    charTint: [1.0, 1.0, 1.0],
    charShade: 0.62,
    charGrad: 0.18,
    bodyGrad: 0.14,
    sideTint: [0.94, 0.97, 1.04],
    actorShadow: true,
    sunDisc: "#ffffff",
  },
  blueprint: {
    az: -40,
    el: 54,
    sky: "#98b8e0",
    ground: "#24436e",
    hemiI: 1.05,
    sunCol: "#e6f2ff",
    sunI: 1.9,
    bias: -0.0005,
    normalBias: 0.01,
    lit: [0.98, 1.02, 1.08],
    shade: [0.46, 0.62, 0.96],
    lift: [0.08, 0.15, 0.28],
    lambert: 0.4,
    sideK: 0.22,
    term: 0.04,
    fog: "#1f3c66",
    fogNear: 75,
    fogFar: 460,
    charTint: [0.95, 0.98, 1.05],
    charShade: 0.58,
    charGrad: 0.18,
    bodyGrad: 0.12,
    sideTint: [0.85, 0.94, 1.12],
    actorShadow: false,
    sunDisc: "#e6f2ff",
  },
};

export const LOOK: Record<LightPresetId, SkyLook> = {
  day: {
    sky: {
      c: ["#a8cef5", "#6db6f3", "#388ee5", "#1c67d1", "#1453bd"],
      e: [0, 3, 12, 34, 72],
    },
    cloud: { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" },
    water: {
      near: "#2b6eb4",
      mid: "#3e8de0",
      far: "#8bc1f4",
      crest: "#b8deff",
      trough: "#225ca0",
      glint: "#eef8ff",
      shade: [0.48, 0.55, 0.85],
    },
    bounce: [0.06, 0.055, 0.04],
    sat: 1.06,
    showSunDisc: false,
  },
  golden: {
    sky: {
      c: ["#ebb999", "#ebba9e", "#c9a8b8", "#888dc2", "#5c6eb8"],
      e: [0, 3, 12, 34, 72],
    },
    cloud: { lit: "#ffd2a8", mid: "#f2a08f", shade: "#a98fc4" },
    water: {
      near: "#304a6c",
      mid: "#5c657e",
      far: "#eb9a74",
      crest: "#f7c294",
      trough: "#223452",
      glint: "#ffe4b8",
      shade: [0.3, 0.28, 0.48],
    },
    bounce: [0.06, 0.045, 0.025],
    sat: 1.05,
    showSunDisc: true,
  },
  night: {
    sky: {
      c: ["#253459", "#1d2a4b", "#15203b", "#0e1529", "#080d1c"],
      e: [0, 5, 16, 40, 75],
    },
    cloud: { lit: "#6f86b8", mid: "#42537d", shade: "#252f4d" },
    water: {
      near: "#131c33",
      mid: "#1d2d4f",
      far: "#2b416c",
      crest: "#6b8bc4",
      trough: "#0b1224",
      glint: "#bcd7ff",
      shade: [0.22, 0.28, 0.48],
    },
    bounce: [0.02, 0.03, 0.06],
    sat: 0.96,
    showSunDisc: true,
  },
  overcast: {
    sky: {
      c: ["#c5d1e0", "#b8c7da", "#9fb4cf", "#839cbe", "#6d88ae"],
      e: [0, 4, 15, 38, 74],
    },
    cloud: { lit: "#eef2f7", mid: "#cfd8e3", shade: "#aebbc9" },
    water: {
      near: "#395670",
      mid: "#587996",
      far: "#9cb2c8",
      crest: "#c9d9e8",
      trough: "#2e465c",
      glint: "#edf4fa",
      shade: [0.55, 0.62, 0.74],
    },
    bounce: [0.05, 0.05, 0.06],
    sat: 0.92,
    showSunDisc: false,
  },
  indoor: {
    sky: {
      c: ["#d8c8b8", "#c9b6a3", "#b49f8b", "#96816f", "#7a6758"],
      e: [0, 6, 18, 42, 76],
    },
    cloud: { lit: "#faf1e6", mid: "#e0cfbd", shade: "#bea794" },
    water: {
      near: "#2b5d7a",
      mid: "#437f9e",
      far: "#8ab3c9",
      crest: "#cde4f0",
      trough: "#214961",
      glint: "#fff5e6",
      shade: [0.46, 0.48, 0.62],
    },
    bounce: [0.07, 0.05, 0.035],
    sat: 1.04,
    showSunDisc: false,
  },
  studio: {
    sky: {
      c: ["#dfe7f2", "#d0dced", "#bccde4", "#a0b7d6", "#87a2c7"],
      e: [0, 5, 16, 38, 72],
    },
    cloud: { lit: "#ffffff", mid: "#e9eff7", shade: "#cfd8e8" },
    water: {
      near: "#3170a8",
      mid: "#4b8ec7",
      far: "#97c4eb",
      crest: "#d6ecff",
      trough: "#255887",
      glint: "#ffffff",
      shade: [0.52, 0.6, 0.82],
    },
    bounce: [0.06, 0.06, 0.06],
    sat: 1.0,
    showSunDisc: false,
  },
  blueprint: {
    sky: {
      c: ["#1f3c66", "#1a345c", "#14294a", "#0e203c", "#0a172e"],
      e: [0, 5, 18, 42, 74],
    },
    cloud: { lit: "#cfe4ff", mid: "#7da8e0", shade: "#456ca8" },
    water: {
      near: "#13294b",
      mid: "#1e3e6e",
      far: "#2e5994",
      crest: "#7fb4f2",
      trough: "#0b1a33",
      glint: "#d6ebff",
      shade: [0.25, 0.42, 0.72],
    },
    bounce: [0.04, 0.08, 0.14],
    sat: 0.95,
    showSunDisc: false,
  },
};

export const LIGHT_PRESET_DESCRIPTIONS: Record<
  LightPresetId,
  { name: string; description: string; tags: string[] }
> = {
  day: {
    name: "Storybook Day",
    description: "Crisp blue sky, warm cream key, cool blue-violet shade for vibrant explainers.",
    tags: ["exterior", "bright", "calibrated"],
  },
  golden: {
    name: "Golden Hour",
    description: "Low 7-deg warm amber sun, purple shadow lift, and glowing sun disc/halo.",
    tags: ["sunset", "cinematic", "warm"],
  },
  night: {
    name: "Moonlit Night",
    description: "Deep slate navy sky with cool silver-blue moonlight and crisp contrast.",
    tags: ["night", "dramatic", "moonlight"],
  },
  overcast: {
    name: "Soft Overcast",
    description: "Even diffused skylight with gentle shadow contrast for technical clarity.",
    tags: ["neutral", "technical", "soft"],
  },
  indoor: {
    name: "Warm Workshop / Indoor",
    description: "Amber interior tungsten warmth balanced against soft violet ambient bounce.",
    tags: ["interior", "workshop", "lab"],
  },
  studio: {
    name: "Clean Product Studio",
    description: "High-key neutral studio lighting designed for mechanical cutaways and products.",
    tags: ["product", "cutaway", "clean"],
  },
  blueprint: {
    name: "Engineering Blueprint",
    description: "Architectural cyan/cobalt schematic palette for structural diagrams.",
    tags: ["cad", "schematic", "engineering"],
  },
};
