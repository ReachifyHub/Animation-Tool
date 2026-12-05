import * as THREE from "three";
import type { LightPresetId } from "../core/types";
import { ResourceManager } from "../core/ResourceManager";
import { LOOK } from "../render/lights";
import { LFB, untone } from "../render/shade";
import { quadUp } from "./build";
import { waterFar, waterNear } from "./paint";

const WATER_DECL = `#include <common>
varying vec3 vWP;
uniform vec3 wNearC, wMidC, wFarC, wCrest, wTrough, wGlint, wShade;
uniform sampler2D wNearTex, wFarTex;
uniform float wTime;`;

const WATER_COL = `
  vec3 wV = vWP - cameraPosition;
  float wd = length(wV);
  float wDep = asin(clamp(-wV.y / wd, 0.0, 1.0));
  float wf = 1.0 - smoothstep(0.0, 0.42, wDep);
  vec3 wc = mix(mix(wNearC, wMidC, smoothstep(0.0, 0.55, wf)), wFarC, smoothstep(0.55, 1.0, wf));
  vec2 wp = vWP.xz + vec2(0.35 * wTime, 0.0);
  vec4 mk = mix(texture2D(wNearTex, wp / 8.0), texture2D(wFarTex, wp / 40.0 + 0.37), smoothstep(25.0, 90.0, wd));
  wc = mix(wc, wTrough, mk.g * 0.6);
  wc = mix(wc, wCrest, mk.r * 0.7);
  wc = mix(wc, wGlint, mk.b * (0.3 + 0.5 * wf));
  diffuseColor.rgb = wc;`;

export class WaterRig {
  readonly mesh: THREE.Mesh;
  readonly uniforms: {
    wNearC: { value: THREE.Color };
    wMidC: { value: THREE.Color };
    wFarC: { value: THREE.Color };
    wCrest: { value: THREE.Color };
    wTrough: { value: THREE.Color };
    wGlint: { value: THREE.Color };
    wShade: { value: THREE.Vector3 };
    wNearTex: { value: THREE.Texture };
    wFarTex: { value: THREE.Texture };
    wTime: { value: number };
  };

  constructor(
    rm: ResourceManager,
    parent: THREE.Object3D,
    bounds = { x0: -900, x1: 900, z0: -30, z1: 30, y: 0 }
  ) {
    const wNear = waterNear(rm);
    const wFar = waterFar(rm);
    this.uniforms = {
      wNearC: { value: new THREE.Color() },
      wMidC: { value: new THREE.Color() },
      wFarC: { value: new THREE.Color() },
      wCrest: { value: new THREE.Color() },
      wTrough: { value: new THREE.Color() },
      wGlint: { value: new THREE.Color() },
      wShade: { value: new THREE.Vector3(0.48, 0.55, 0.85) },
      wNearTex: { value: wNear },
      wFarTex: { value: wFar },
      wTime: { value: 0 },
    };

    const waterM = rm.trackMaterial(new THREE.MeshLambertMaterial({ color: 0xffffff }));
    waterM.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uniforms);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;"
        );
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", WATER_DECL)
        .replace("#include <map_fragment>", WATER_COL)
        .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
        .replace(
          "#include <lights_fragment_end>",
          "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);"
        );
    };
    waterM.customProgramCacheKey = () => "river_shader_v1";

    const geo = rm.trackGeometry(quadUp(bounds.x0, bounds.x1, bounds.z0, bounds.z1, 1, 1, bounds.y));
    this.mesh = new THREE.Mesh(geo, waterM);
    this.mesh.receiveShadow = true;
    parent.add(this.mesh);
  }

  update(light: LightPresetId, timeSec: number): void {
    const wc = LOOK[light].water;
    untone(wc.near, this.uniforms.wNearC.value);
    untone(wc.mid, this.uniforms.wMidC.value);
    untone(wc.far, this.uniforms.wFarC.value);
    untone(wc.crest, this.uniforms.wCrest.value);
    untone(wc.trough, this.uniforms.wTrough.value);
    untone(wc.glint, this.uniforms.wGlint.value);
    this.uniforms.wShade.value.set(...wc.shade);
    this.uniforms.wTime.value = timeSec;
  }
}
