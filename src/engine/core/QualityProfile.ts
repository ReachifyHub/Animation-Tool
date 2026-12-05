import type { QualityMode } from "./types";

export interface QualityProfile {
  mode: QualityMode;
  shadowMapSize: number;
  multisampling: number;
  inkEnabled: boolean;
  lensEnabled: boolean;
  grainEnabled: boolean;
  bloomEnabled: boolean;
  bloomLevels: number;
  dpr: number;
  vegDetail: 0 | 1 | 2;
  dualCanvasCrossfade: boolean;
  maxTextureSize: number;
}

export const QUALITY_PROFILES: Record<QualityMode, QualityProfile> = {
  preview: {
    mode: "preview",
    shadowMapSize: 1024,
    multisampling: 0,
    inkEnabled: true,
    lensEnabled: false,
    grainEnabled: false,
    bloomEnabled: false,
    bloomLevels: 3,
    dpr: 1,
    vegDetail: 2,
    dualCanvasCrossfade: false,
    maxTextureSize: 1024,
  },
  standard: {
    mode: "standard",
    shadowMapSize: 2048,
    multisampling: 2,
    inkEnabled: true,
    lensEnabled: true,
    grainEnabled: true,
    bloomEnabled: true,
    bloomLevels: 5,
    dpr: 1,
    vegDetail: 1,
    dualCanvasCrossfade: false,
    maxTextureSize: 2048,
  },
  production: {
    mode: "production",
    shadowMapSize: 4096,
    multisampling: 4,
    inkEnabled: true,
    lensEnabled: true,
    grainEnabled: true,
    bloomEnabled: true,
    bloomLevels: 6,
    dpr: 1,
    vegDetail: 0,
    dualCanvasCrossfade: true,
    maxTextureSize: 2048,
  },
};

export const getQualityProfile = (mode: QualityMode = "standard"): QualityProfile =>
  QUALITY_PROFILES[mode];
