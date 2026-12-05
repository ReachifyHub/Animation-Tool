import * as THREE from "three";
import type { LightPresetId } from "../core/types";
import { ResourceManager } from "../core/ResourceManager";
import { LIGHTS, LOOK } from "../render/lights";
import { CHAR, TONE, untone } from "../render/shade";
import { NOINK } from "../render/ink";
import { cloudHD } from "./paint";

export class SkyRig {
  readonly sky: THREE.Mesh;
  readonly skyMat: THREE.ShaderMaterial;
  readonly sunDisc: THREE.Sprite;
  readonly sunHalo: THREE.Sprite;
  readonly clouds: THREE.Mesh[] = [];
  readonly fog = new THREE.Fog("#a8cef5", 90, 600);
  readonly hemi: THREE.HemisphereLight;
  readonly sun: THREE.DirectionalLight;
  readonly sunDir = new THREE.Vector3(-0.6, 0.7, -0.4).normalize();
  private cloudCache = new Map<LightPresetId, THREE.Texture[]>();

  constructor(private rm: ResourceManager, parent: THREE.Object3D, cloudCount = 9) {
    this.hemi = new THREE.HemisphereLight("#a4cbff", "#5c4a82", 1.0);
    parent.add(this.hemi);

    this.sun = new THREE.DirectionalLight("#fff4dc", 2.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 220;
    const d = 38;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    parent.add(this.sun);
    parent.add(this.sun.target);

    this.skyMat = rm.trackMaterial(
      new THREE.ShaderMaterial({
        uniforms: {
          c0: { value: new THREE.Color() },
          c1: { value: new THREE.Color() },
          c2: { value: new THREE.Color() },
          c3: { value: new THREE.Color() },
          c4: { value: new THREE.Color() },
          e: { value: new THREE.Vector4() },
        },
        vertexShader:
          "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
          void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
            vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
            c = mix(c, c2, smoothstep(e.x, e.y, el));
            c = mix(c, c3, smoothstep(e.y, e.z, el));
            c = mix(c, c4, smoothstep(e.z, e.w, el));
            gl_FragColor = vec4(c, 1.0); }`,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );

    this.sky = new THREE.Mesh(rm.trackGeometry(new THREE.SphereGeometry(1100, 40, 20)), this.skyMat);
    this.sky.renderOrder = -1;
    this.sky.frustumCulled = false;
    this.sky.layers.set(NOINK);
    parent.add(this.sky);

    const discTex = rm.ctex("sunDisc", 128, 128, (g) => {
      const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
    });

    const haloTex = rm.ctex("sunHalo", 256, 256, (g) => {
      const im = g.createImageData(256, 256);
      for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
          const u = Math.hypot(x - 127.5, y - 127.5) / 128;
          const a =
            (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) *
            (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
          const i = (y * 256 + x) * 4;
          im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
          im.data[i + 3] = Math.round(255 * Math.min(1, a));
        }
      }
      g.putImageData(im, 0, 0);
    });

    this.sunDisc = new THREE.Sprite(
      rm.trackMaterial(
        new THREE.SpriteMaterial({
          map: discTex,
          color: new THREE.Color(6.0, 4.4, 2.4),
          fog: false,
          depthWrite: false,
        })
      )
    );
    this.sunHalo = new THREE.Sprite(
      rm.trackMaterial(
        new THREE.SpriteMaterial({
          map: haloTex,
          color: new THREE.Color(1, 1, 1),
          fog: false,
          depthWrite: false,
          depthTest: true,
          transparent: true,
          blending: THREE.AdditiveBlending,
        })
      )
    );
    this.sunDisc.renderOrder = -0.5;
    this.sunHalo.renderOrder = 5;
    for (const s of [this.sunDisc, this.sunHalo]) {
      s.frustumCulled = false;
      s.layers.set(NOINK);
      parent.add(s);
    }

    const cloudGeo = rm.trackGeometry(new THREE.PlaneGeometry(1, 1));
    const initialMaps = this.getCloudMaps("day");
    for (let i = 0; i < cloudCount; i++) {
      const a = (i / cloudCount) * Math.PI * 2 + 0.3;
      const d = 620 + (i % 3) * 60;
      const mat = rm.trackMaterial(
        new THREE.MeshBasicMaterial({
          map: initialMaps[i % 4],
          color: new THREE.Color(1.1, 1.1, 1.1),
          transparent: true,
          depthWrite: false,
          fog: false,
        })
      );
      const m = new THREE.Mesh(cloudGeo, mat);
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d);
      m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m);
      parent.add(m);
    }
  }

  private getCloudMaps(light: LightPresetId): THREE.Texture[] {
    let arr = this.cloudCache.get(light);
    if (!arr) {
      const pal = LOOK[light].cloud;
      arr = [0, 1, 2, 3].map((k) => cloudHD(this.rm, k, pal));
      this.cloudCache.set(light, arr);
    }
    return arr;
  }

  applyLight(light: LightPresetId): void {
    const L = LIGHTS[light];
    const K = LOOK[light];
    const az = THREE.MathUtils.degToRad(L.az);
    const el = THREE.MathUtils.degToRad(L.el);
    this.sunDir
      .set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az))
      .normalize();

    this.hemi.color.set(L.sky);
    this.hemi.groundColor.set(L.ground);
    this.hemi.intensity = L.hemiI;

    this.sun.color.set(L.sunCol);
    this.sun.intensity = L.sunI;
    this.sun.shadow.bias = L.bias;
    this.sun.shadow.normalBias = L.normalBias;
    this.sun.position.copy(this.sunDir).multiplyScalar(80);
    this.sun.target.position.set(0, 0, 0);

    TONE.uLitCol.value.set(...L.lit);
    TONE.uShadeCol.value.set(...L.shade);
    TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert;
    TONE.uSideK.value = L.sideK;
    TONE.uTerm.value = L.term;
    TONE.uBounce.value.set(...K.bounce);
    TONE.uSat.value = K.sat;

    CHAR.uCharTint.value.set(...L.charTint);
    CHAR.uCharShade.value = L.charShade;
    CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad;
    CHAR.uSideTint.value.set(...L.sideTint);
  }

  update(
    light: LightPresetId,
    cam: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    sunDir?: THREE.Vector3,
    hideClouds = false
  ): void {
    this.applyLight(light);
    const dir = sunDir ?? this.sunDir;
    const K = LOOK[light];
    const L = LIGHTS[light];
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hex, i) => untone(hex, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);

    untone(L.fog, this.fog.color);
    this.fog.near = L.fogNear;
    this.fog.far = L.fogFar;
    scene.fog = this.fog;
    scene.background = null;

    this.sunDisc.visible = K.showSunDisc;
    this.sunHalo.visible = K.showSunDisc;
    if (K.showSunDisc) {
      this.sunDisc.position.copy(cam.position).addScaledVector(dir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position);
      this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }

    const maps = this.getCloudMaps(light);
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i];
      m.visible = !hideClouds && light !== "blueprint";
      if (!m.visible) continue;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).map = maps[i % 4];
    }
  }
}
