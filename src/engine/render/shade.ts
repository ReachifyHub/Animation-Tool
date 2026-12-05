import * as THREE from "three";
import type { StylePresetId } from "../core/types";

const BASE = THREE.ShaderChunk.lights_fragment_begin;
const AT = BASE.indexOf("RE_Direct(");
if (AT < 0) {
  throw new Error("lights_fragment_begin has no RE_Direct call in this Three.js version");
}

export const TONE = {
  uLitCol: { value: new THREE.Vector3(1.05, 1.01, 0.96) },
  uShadeCol: { value: new THREE.Vector3(0.68, 0.72, 1.18) },
  uShadeLift: { value: new THREE.Vector3(0.1, 0.14, 0.3) },
  uLambert: { value: 0.45 },
  uSideK: { value: 0.25 },
  uTerm: { value: 0.03 },
  uBounce: { value: new THREE.Vector3(0.06, 0.055, 0.04) },
  uSat: { value: 1.06 },
  uCelMode: { value: 0.0 },
};

export const CHAR = {
  uCharTint: { value: new THREE.Vector3(1, 1, 1) },
  uCharShade: { value: 0.56 },
  uGrad: { value: 0.22 },
  uBodyGrad: { value: 0.16 },
  uSideTint: { value: new THREE.Vector3(0.88, 0.93, 1.08) },
};

export const LFB =
  "float ttNdl = 1.0;\n" +
  BASE.slice(0, AT) +
  "ttNdl = clamp(dot(geometryNormal, directLight.direction), -1.0, 1.0);\n" +
  "#ifdef USE_SHADOWMAP\n" +
  "if (directLight.visible && directionalLightShadows[0].shadowIntensity > 0.0) { sunVis = getShadowMask(); }\n" +
  "#endif\n" +
  BASE.slice(AT);

export const twoTone = <T extends THREE.Material>(mat: T, spec = 0): T => {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.(sh, r);
    Object.assign(sh.uniforms, TONE);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform vec3 uLitCol, uShadeCol, uShadeLift, uBounce;
uniform float uLambert, uSideK, uTerm, uSat, uCelMode;`
      )
      .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
float ttUp = 0.5 + 0.5 * geometryNormal.y;
float ttK = smoothstep(-uTerm, uTerm, ttNdl) * sunVis;
float ttFacing = max(0.0, ttNdl) * sunVis;
float ttGrad = (1.0 - uLambert) + uLambert * ttFacing;
float ttSide = 1.0 - uSideK * (1.0 - ttFacing) * (1.0 - ttUp);
float ttCel = mix(ttGrad, step(0.12, ttFacing) * 0.35 + 0.65, uCelMode);
vec3 ttCol = mix(uShadeCol * (1.0 - uLambert * 0.25 + uLambert * 0.25 * ttUp) * ttSide, uLitCol * ttCel, ttK);
reflectedLight.directDiffuse = diffuseColor.rgb * ttCol + uBounce * (1.0 - ttUp) * (0.4 + 0.6 * diffuseColor.rgb);
reflectedLight.indirectDiffuse = diffuseColor.rgb * uShadeLift * (0.5 + 0.5 * ttUp);
float ttY = dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722));
reflectedLight.directDiffuse = mix(vec3(ttY), reflectedLight.directDiffuse, uSat);
reflectedLight.directSpecular *= ${spec.toFixed(2)} * ttK;`
      );
  };
  const pk = mat.customProgramCacheKey?.() ?? "";
  mat.customProgramCacheKey = () => `twoTone:${spec}:${pk}`;
  return mat;
};

/** Style-aware helper converting/wrapping Lambert/Phong/Standard materials according to active visual style */
export const applyStyleShader = <T extends THREE.Material>(
  mat: T,
  style: StylePresetId,
  spec = 0
): T => {
  if (style === "realistic-lit") {
    return mat;
  }
  return twoTone(mat, spec);
};

export const setShaderStyleMode = (style: StylePresetId): void => {
  TONE.uCelMode.value = style === "clean-cel" ? 1.0 : 0.0;
};

const inv = (y: number): number => {
  const c = Math.max(0.0001, Math.min(0.9999, y));
  let lo = 0;
  let hi = 25;
  for (let i = 0; i < 22; i++) {
    const x = (lo + hi) * 0.5;
    let f = x;
    if (x >= 0.08) {
      const n = (x - 0.08) / 0.88;
      f = 1 - 0.92 / (1 + n) - 0.04 * (1 - Math.min(1, n));
    }
    if (f < c) lo = x;
    else hi = x;
  }
  return (lo + hi) * 0.5;
};

const _c = new THREE.Color();
export const untone = (hex: string, out = new THREE.Color()): THREE.Color => {
  _c.set(hex);
  const k = Math.max(_c.r, _c.g, _c.b);
  return k < 1e-4
    ? out.setRGB(0, 0, 0)
    : out.copy(_c).multiplyScalar(inv(k) / k);
};
