import * as THREE from "three";
import { ResourceManager } from "@engine/core/ResourceManager";
import type { SceneController, SceneUpdateContext, V3 } from "@engine/core/types";
import {
  Batch,
  MatLibrary,
  Strand,
  V,
  VegFactory,
  beamBetween,
  boxGeo,
  quadUp as engineQuadUp,
  type Ray,
} from "@engine/world/build";
import {
  beamHD,
  beamTex,
  bedTex,
  cloudHD,
  cobbleHD,
  grassHD,
  planksHD,
  stoneHD,
  waterFar,
  waterNear,
} from "@engine/world/paint";
import { LIGHTS, LOOK } from "@engine/render/lights";
import { CHAR, LFB, TONE, twoTone, untone } from "@engine/render/shade";
import { NOINK } from "@engine/render/ink";
import { ActorSprite, FxSprite, SpritePool, SU_SWING } from "@engine/characters/cast";
import { fxSign, Pen } from "@engine/characters/toon";
import { buildHandCart } from "@assets/index";
import {
  ANCHOR,
  BRIDGE_FPS,
  BRIDGE_SHOTS,
  D0,
  FOREGROUND,
  PARK,
  SNAP,
  bridgeDofAt,
  bridgeState,
  camAt,
  deckY,
  dropW,
  front,
  shapeZ,
  smooth,
  snapEnd,
  type BridgeState,
} from "./story";
import { buildBridgeTown, flagTex } from "./town";
import { SIGN_AT, creakFx, snapFx, splashFx, stage } from "./cast";

const NZ = 121;
const ZS = Array.from({ length: NZ }, (_, j) => -30 + j * 0.5);
const POSTS = Array.from({ length: 41 }, (_, k) => -30 + k * 1.5);
const HANG = Array.from({ length: 35 }, (_, k) => -25.5 + k * 1.5);
const CZ = Array.from({ length: 73 }, (_, k) => -27 + k * 0.75);
const FLAGS = Array.from({ length: 47 }, (_, k) => -25.3 + k * 1.1);
const catY = (z: number) => 8.5 + 8.1 * (z / 27) ** 2;
const TOP = 16.6;
const BOLT: V3 = [ANCHOR[0], ANCHOR[1] + 0.24, ANCHOR[2]];

export const chainY = (z: number, b: BridgeState) => {
  const intact = catY(z) + b.bounce * shapeZ(z) * 0.85;
  const k = b.drop * dropW(z);
  return intact + (deckY(z, b) + 0.3 - intact) * k;
};

const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  2: { az: 120 },
  11: { az: -70, el: 8 },
  12: { az: -30, el: 18 },
};

const sightLines = (): Ray[] => {
  const out: Ray[] = [];
  for (const s of BRIDGE_SHOTS) {
    for (let f = s.a - 8; f < s.b + 8; f += 2) {
      const c = camAt(s.id, Math.max(0, f));
      const o = V(...c.pos);
      const look = V(...c.look);
      const fw = look.clone().sub(o);
      const len = fw.length() || 1;
      fw.normalize();
      const rt = fw.clone().cross(V(0, 1, 0)).normalize();
      const up = rt.clone().cross(fw);
      const ty = Math.tan((c.fov * Math.PI) / 360);
      const tx = ty * (9 / 16);
      for (const [sx, sy] of [
        [0, 0],
        [-0.6, 0],
        [0.6, 0],
        [0, 0.6],
        [0, -0.4],
      ]) {
        out.push({
          o,
          d: fw.clone().addScaledVector(rt, sx * tx).addScaledVector(up, sy * ty),
          len,
          core: sx === 0 && sy === 0,
        });
      }
    }
  }
  return out;
};

const wallQuad = (x0: number, x1: number, z: number, dir: number) => {
  const g = new THREE.BufferGeometry();
  const y0 = -0.6;
  const y1 = D0;
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z],
      3
    )
  );
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(Array(6).fill([0, 0, dir]).flat(), 3)
  );
  const u = Math.abs(x1 - x0) / 4;
  const v = (y1 - y0) / 4;
  g.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2)
  );
  return g;
};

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

export function createBridgeSceneController(): SceneController {
  let rmRef: ResourceManager | null = null;
  let root = new THREE.Group();
  const pool = new SpritePool();
  let actors: ActorSprite[] = [];
  let fxs: FxSprite[] = [];
  let swing: ActorSprite | null = null;

  let hemi: THREE.HemisphereLight;
  let sun: THREE.DirectionalLight;
  let sky: THREE.Mesh;
  let skyMat: THREE.ShaderMaterial;
  const fog = new THREE.Fog("#bccbec", 25, 420);
  let WU: Record<string, THREE.IUniform>;
  let sunDisc: THREE.Sprite;
  let sunHalo: THREE.Sprite;
  const sunCache = new Map<number, THREE.Vector3>();
  let cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  let fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  let deckTop: THREE.BufferGeometry;
  let deckSide: THREE.BufferGeometry;
  let posts: THREE.InstancedMesh;
  let hangers: THREE.InstancedMesh;
  let ribs: THREE.InstancedMesh;
  let bunting: THREE.InstancedMesh;
  let rails: Strand[] = [];
  let chains: Strand[] = [];
  let stays: Strand[] = [];
  let boltA: THREE.Mesh;
  let boltB: THREE.Mesh;
  let eye: THREE.Mesh;
  let flags: THREE.Mesh[] = [];
  let smoke: { m: THREE.Mesh; mat: THREE.MeshLambertMaterial; top: V3; k: number }[] = [];
  let clouds: THREE.Mesh[] = [];
  let signGroup = new THREE.Group();

  const frustum = new THREE.Frustum();
  const m4 = new THREE.Matrix4();
  const v3 = new THREE.Vector3();
  const sph = new THREE.Sphere();

  const getActor = (i: number) => {
    while (actors.length <= i) actors.push(new ActorSprite(root));
    return actors[i];
  };
  const getFx = (i: number) => {
    while (fxs.length <= i) fxs.push(new FxSprite(root));
    return fxs[i];
  };

  const shotSun = (id: number, s: (typeof BRIDGE_SHOTS)[number], L: (typeof LIGHTS)["day"]) => {
    const cached = sunCache.get(id);
    if (cached) return cached;
    let fx = 0;
    let fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f);
      const x = c.look[0] - c.pos[0];
      const z = c.look[2] - c.pos[2];
      const n = Math.hypot(x, z) || 1;
      fx += x / n;
      fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1;
    fx /= n;
    fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az);
    const el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az);
    const hz = fz * Math.cos(az) + fx * Math.sin(az);
    const vec = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    sunCache.set(id, vec);
    return vec;
  };

  const poseBridge = (b: BridgeState, t: number, tau: number, id: number) => {
    const dy = ZS.map((z) => deckY(z, b));
    const top = deckTop.attributes.position.array as Float32Array;
    const tn = deckTop.attributes.normal.array as Float32Array;
    const side = deckSide.attributes.position.array as Float32Array;
    for (let j = 0; j < NZ; j++) {
      const z = ZS[j];
      const y = dy[j];
      const slope =
        (dy[Math.min(NZ - 1, j + 1)] - dy[Math.max(0, j - 1)]) /
        ((Math.min(NZ - 1, j + 1) - Math.max(0, j - 1)) * 0.5);
      const nl = Math.hypot(1, slope);
      top.set([-2.5, y, z, 2.5, y, z], j * 6);
      tn.set([0, 1 / nl, -slope / nl, 0, 1 / nl, -slope / nl], j * 6);
      side.set(
        [-2.5, y, z, -2.5, y - 0.45, z, 2.5, y, z, 2.5, y - 0.45, z, -2.5, y - 0.45, z, 2.5, y - 0.45, z],
        j * 18
      );
    }
    deckTop.attributes.position.needsUpdate = true;
    deckTop.attributes.normal.needsUpdate = true;
    deckSide.attributes.position.needsUpdate = true;

    const q = new THREE.Quaternion();
    const one = V(1, 1, 1);
    const pos = V(0, 0, 0);
    const scl = V(1, 1, 1);

    POSTS.forEach((z, k) => {
      const y = deckY(z, b);
      for (const [i, x] of [
        [0, -2.42],
        [1, 2.42],
      ] as const) {
        posts.setMatrixAt(k * 2 + i, m4.compose(pos.set(x, y, z), q, one));
      }
      ribs.setMatrixAt(k, m4.compose(pos.set(0, y - 0.58, z), q, one));
    });
    posts.instanceMatrix.needsUpdate = true;
    ribs.instanceMatrix.needsUpdate = true;

    [
      [-2.42, 1.08],
      [-2.42, 0.6],
      [2.42, 1.08],
      [2.42, 0.6],
    ].forEach(([x, h], i) => rails[i].set(ZS.map((z, j) => V(x, dy[j] + h, z))));
    [-2.7, 2.7].forEach((x, i) => chains[i].set(CZ.map((z) => V(x, chainY(z, b), z))));

    HANG.forEach((z, k) => {
      const base = deckY(z, b);
      const up = Math.max(0.01, chainY(z, b) - base);
      for (const [i, x] of [
        [0, -2.62],
        [1, 2.62],
      ] as const) {
        hangers.setMatrixAt(k * 2 + i, m4.compose(pos.set(x, base, z), q, scl.set(1, up, 1)));
      }
    });
    hangers.instanceMatrix.needsUpdate = true;

    FLAGS.forEach((z, k) => {
      const s = catY(z) - D0 > 3.3 ? 1 : 0;
      for (const [i, x] of [
        [0, -2.78],
        [1, 2.78],
      ] as const) {
        bunting.setMatrixAt(k * 2 + i, m4.compose(pos.set(x, chainY(z, b) - 0.1, z), q, scl.set(s, s, s)));
      }
    });
    bunting.instanceMatrix.needsUpdate = true;

    const sag = (a: THREE.Vector3, e: THREE.Vector3, n: number, dip: number) =>
      Array.from({ length: n }, (_, i) => {
        const u = i / (n - 1);
        return a.clone().lerp(e, u).add(V(0, -dip * 4 * u * (1 - u), 0));
      });

    const drape = (a: THREE.Vector3, x: number, e: THREE.Vector3, n: number) => {
      const w = V(x, D0 + 0.12, -30.1);
      const h = Math.floor(n / 2);
      return Array.from({ length: n }, (_, i) => {
        if (i < h) {
          const u = i / h;
          return V(a.x + (w.x - a.x) * u, a.y + (w.y - a.y) * u * u, a.z + (w.z - a.z) * u);
        }
        const u = (i - h) / (n - 1 - h);
        return V(
          w.x + (e.x - w.x) * u,
          D0 + 0.12 + (e.y - D0 - 0.12) * u ** 3,
          w.z + (e.z - w.z) * u
        );
      });
    };

    const blend = (a: THREE.Vector3[], c: THREE.Vector3[], k: number) =>
      a.map((p, i) => p.clone().lerp(c[i], k));

    const n = 18;
    const kd = smooth(b.drop);
    stays[2].set(sag(V(-2.7, TOP, 27), V(-2.7, D0 + 0.86, 37), n, 0.5));
    stays[3].set(sag(V(2.7, TOP, 27), V(2.7, D0 + 0.86, 37), n, 0.5));

    const endR = V(2.7, D0 + 0.86, -37);
    stays[1].set(blend(sag(V(2.7, TOP, -27), endR, n, 0.5), drape(V(2.7, chainY(-27, b), -27), 2.7, endR, n), kd));

    const jerk = id === 8 && b.snap === 0 ? 0.06 * b.bounce : 0;
    const e = V(...snapEnd(b.snap)).add(V(0, 0.24 + 0.4 * jerk, jerk));
    const whip = sag(
      V(-2.7, TOP, -27),
      e,
      n,
      b.snap > 0 ? 0.25 + 0.6 * Math.sin(Math.min(1, b.snap) * Math.PI) : 0.5
    );
    const fallenEnd = e.clone().lerp(V(-3.3, D0 + 0.12, -33.2), kd);
    stays[0].set(blend(whip, drape(V(-2.7, chainY(-27, b), -27), -2.9, fallenEnd, n), kd));
    eye.position.copy(b.drop > 0 ? fallenEnd : e);

    const ts = id === 15 || b.snap === 0 ? -1 : Math.max(0, id >= 9 ? 9 : tau - SNAP);
    if (ts < 0) {
      boltA.position.set(BOLT[0] - 0.155, BOLT[1] + 0.4 * jerk, BOLT[2] + jerk);
      boltB.position.set(BOLT[0] + 0.155, BOLT[1] + 0.4 * jerk, BOLT[2] + jerk);
      boltA.rotation.set(0, 0, 0);
      boltB.rotation.set(0, 0, 0);
      eye.position.copy(e);
    } else {
      for (const [m, vx, vy, vz, sp] of [
        [boltA, -2.4, 4.4, 1.1, 17],
        [boltB, 2.1, 3.7, -0.9, -14],
      ] as const) {
        const tl = Math.min(
          ts,
          (vy + Math.sqrt(vy * vy + 2 * 9.8 * (BOLT[1] - D0 - 0.08))) / 9.8
        );
        m.position.set(
          BOLT[0] + vx * tl + (vx > 0 ? 0.155 : -0.155),
          BOLT[1] + vy * tl - 4.9 * tl * tl,
          BOLT[2] + vz * tl
        );
        m.rotation.set(sp * tl * 0.4, sp * tl, 0);
      }
    }

    for (const fl of flags) {
      const p = fl.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const u = (i % 13) / 12;
        const y = i < 13 ? 0.5 : -0.5;
        p.setXYZ(
          i,
          -u * 1.7,
          y + 0.05 * u * Math.sin(t * 4 - u * 3),
          0.24 * u * Math.sin(t * 5.5 - u * 5 + fl.position.z)
        );
      }
      p.needsUpdate = true;
    }
  };

  return {
    init(scene, rm, ctx) {
      const resMgr = rm as unknown as ResourceManager;
      rmRef = resMgr;
      root = new THREE.Group();
      scene.add(root);

      const mats = new MatLibrary(resMgr);
      const b = new Batch(resMgr);

      // Sky + Lighting
      skyMat = resMgr.trackMaterial(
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
      sky = new THREE.Mesh(
        resMgr.trackGeometry(new THREE.SphereGeometry(1100, 36, 20)),
        skyMat
      );
      sky.renderOrder = -1;
      sky.frustumCulled = false;
      sky.layers.set(NOINK);
      root.add(sky);

      const discTex = resMgr.ctex("bridgeSunDisc", 128, 128, (g) => {
        const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64);
        gr.addColorStop(0, "rgba(255,255,255,1)");
        gr.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = gr;
        g.fillRect(0, 0, 128, 128);
      });
      const haloTex = resMgr.ctex("bridgeSunHalo", 256, 256, (g) => {
        const im = g.createImageData(256, 256);
        for (let y = 0; y < 256; y++) {
          for (let x = 0; x < 256; x++) {
            const u = Math.hypot(x - 127.5, y - 127.5) / 128;
            const a =
              (0.55 * Math.exp(-((u / 0.25) ** 2)) +
                0.35 * Math.exp(-((u / 0.6) ** 2))) *
              (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
            const i = (y * 256 + x) * 4;
            im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
            im.data[i + 3] = Math.round(255 * Math.min(1, a));
          }
        }
        g.putImageData(im, 0, 0);
      });

      sunDisc = new THREE.Sprite(
        resMgr.trackMaterial(
          new THREE.SpriteMaterial({
            map: discTex,
            color: new THREE.Color(6.0, 4.4, 2.4),
            fog: false,
            depthWrite: false,
          })
        )
      );
      sunHalo = new THREE.Sprite(
        resMgr.trackMaterial(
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
      sunDisc.renderOrder = -0.5;
      sunHalo.renderOrder = 5;
      sunDisc.frustumCulled = false;
      sunHalo.frustumCulled = false;
      sunDisc.layers.set(NOINK);
      sunHalo.layers.set(NOINK);
      root.add(sunDisc, sunHalo);

      hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
      sun = new THREE.DirectionalLight("#fff0d6", 2.6);
      sun.castShadow = true;
      root.add(hemi, sun, sun.target);

      cloudMaps = {
        day: [0, 1, 2, 3].map((k) => cloudHD(resMgr, k, LOOK.day.cloud)),
        golden: [0, 1, 2, 3].map((k) => cloudHD(resMgr, k, LOOK.golden.cloud)),
      };
      const cloudGeo = resMgr.trackGeometry(new THREE.PlaneGeometry(1, 1));
      clouds = [];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.3;
        const d = 620 + (i % 3) * 60;
        const m = new THREE.Mesh(
          cloudGeo,
          resMgr.trackMaterial(
            new THREE.MeshBasicMaterial({
              map: cloudMaps.day[i % 4],
              color: new THREE.Color(1.1, 1.1, 1.1),
              transparent: true,
              depthWrite: false,
              fog: false,
            })
          )
        );
        const w = 130 + (i % 4) * 30;
        m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d);
        m.scale.set(w, w / 2, 1);
        m.layers.set(NOINK);
        clouds.push(m);
        root.add(m);
      }

      // Ground, banks, quays, stone towers
      const grassM = mats.lam("grassHD", () => ({ map: grassHD(resMgr) }));
      const cobbleM = mats.lam("cobbleHD", () => ({ map: cobbleHD(resMgr) }));
      const wallM = mats.lam("wallHD", () => ({
        map: stoneHD(resMgr, "wallHD", ["#c9bcaa", "#bfb19f", "#d1c5b4", "#b8aa97"], "#958776"),
      }));
      const copeM = mats.lam("copeHD", () => ({
        map: stoneHD(resMgr, "copeHD", ["#e6dccd", "#ddd3c3", "#ece4d6", "#d6cbba"], "#aea293"),
      }));
      const towerM = mats.lam("towerHD", () => ({ map: stoneHD(resMgr, "towerHD") }));
      const ironM = resMgr.trackMaterial(
        twoTone(
          new THREE.MeshPhongMaterial({ color: "#3d414c", specular: "#8a8a8a", shininess: 60 }),
          0.15
        )
      );
      const steelM = resMgr.trackMaterial(
        twoTone(
          new THREE.MeshPhongMaterial({ color: "#7d8088", specular: "#b0b0b0", shininess: 45 }),
          0.15
        )
      );
      const woodM = mats.lam("wood", () => ({ map: beamTex(resMgr) }));
      const bedM = mats.lam("bed", () => ({ map: bedTex(resMgr) }));
      const sandM = mats.lam("sand", () => ({ color: "#e2c992" }));

      for (const s of [-1, 1]) {
        const zn = s * 30;
        const zf = s * 900;
        b.add(
          s < 0
            ? engineQuadUp(-900, 900, zf, zn, 450, 217.5, D0)
            : engineQuadUp(-900, 900, zn, zf, 450, 217.5, D0),
          grassM
        );
        b.add(
          s < 0
            ? engineQuadUp(-160, 160, -36.5, -30, 80, 1.625, D0 + 0.012)
            : engineQuadUp(-160, 160, 30, 36.5, 80, 1.625, D0 + 0.012),
          cobbleM
        );
        b.add(
          s < 0
            ? engineQuadUp(-6, 6, -170, -36.5, 3, 33.375, D0 + 0.012)
            : engineQuadUp(-6, 6, 36.5, 170, 3, 33.375, D0 + 0.012),
          cobbleM
        );
        b.add(s < 0 ? wallQuad(-900, 900, -30, 1) : wallQuad(900, -900, 30, -1), wallM);
        for (const [x0, x1] of [
          [-600, -4.6],
          [4.6, 600],
        ]) {
          b.add(
            boxGeo(V(x0, D0, s < 0 ? -30.5 : 30), V(x1, D0 + 0.75, s < 0 ? -30 : 30.5), 2),
            copeM
          );
        }
        b.add(boxGeo(V(-600, D0 - 0.05, s < 0 ? -30.6 : 29.4), V(600, D0 + 0.02, s < 0 ? -29.4 : 30.6), 2), copeM);
      }
      b.add(engineQuadUp(-900, 900, -30, 30, 225, 7.5, -0.6), bedM);

      for (const zc of [-27, 27]) {
        for (const xc of [-3.35, 3.35]) {
          b.add(boxGeo(V(xc - 0.7, -0.6, zc - 0.8), V(xc + 0.7, 15.6, zc + 0.8), 2), towerM);
          b.add(boxGeo(V(xc - 0.95, -0.6, zc - 1.05), V(xc + 0.95, 1.1, zc + 1.05), 2), towerM);
          b.add(boxGeo(V(xc - 0.71, D0 + 3.0, zc - 0.81), V(xc + 0.71, D0 + 3.45, zc + 0.81), 2), copeM);
          const cap = new THREE.ConeGeometry(0.98, 1.5, 4);
          cap.rotateY(Math.PI / 4);
          b.add(cap, towerM, new THREE.Matrix4().makeTranslation(xc, 17.9 + 0.75, zc));
        }
        b.add(boxGeo(V(-4.05, 15.6, zc - 0.8), V(4.05, 17.4, zc + 0.8), 2, true), towerM);
        b.add(boxGeo(V(-4.3, 17.4, zc - 1.0), V(4.3, 17.9, zc + 1.0), 2, true), copeM);
        for (const x of [-2.7, 2.7]) {
          b.add(boxGeo(V(x - 0.22, 16.25, zc - 0.92), V(x + 0.22, 16.95, zc + 0.92), 0, true), ironM);
        }
        b.add(boxGeo(V(-0.07, 17.9, zc - 0.07), V(0.07, 21.4, zc + 0.07)), woodM);
        for (const x of [-2.7, 2.7]) {
          const za = Math.sign(zc) * 37;
          b.add(boxGeo(V(x - 1.0, D0 - 0.4, za - 1.3), V(x + 1.0, D0 + 0.5, za + 1.3), 2), copeM);
          b.add(boxGeo(V(x - 0.45, D0 + 0.5, za - 0.6), V(x + 0.45, D0 + 0.58, za + 0.6)), ironM);
          for (const s of [-1, 1]) {
            b.add(
              boxGeo(V(x + s * 0.15 - 0.045, D0 + 0.58, za - 0.22), V(x + s * 0.15 + 0.045, D0 + 1.02, za + 0.22)),
              ironM
            );
          }
          if (!(x < 0 && za < 0)) {
            const bolt = new THREE.CylinderGeometry(0.075, 0.075, 0.62, 10);
            bolt.rotateZ(Math.PI / 2);
            b.add(bolt, steelM, new THREE.Matrix4().makeTranslation(x, D0 + 0.86, za));
            const eyeGeo = new THREE.TorusGeometry(0.17, 0.05, 8, 18);
            eyeGeo.rotateY(Math.PI / 2);
            b.add(eyeGeo, steelM, new THREE.Matrix4().makeTranslation(x, D0 + 0.86, za));
          }
        }
      }

      // Park swing A-frame
      for (const zz of [-2.2, 2.2]) {
        for (const s of [-1, 1]) {
          b.add(beamBetween(V(PARK[0], D0 + 3.0, PARK[2] + zz), V(PARK[0] + s * 3.0, D0, PARK[2] + zz), 0.15), woodM);
        }
      }
      b.add(beamBetween(V(PARK[0], D0 + 3.0, PARK[2] - 2.35), V(PARK[0], D0 + 3.0, PARK[2] + 2.35), 0.17), woodM);
      const sandG = new THREE.CircleGeometry(3.4, 32);
      sandG.rotateX(-Math.PI / 2);
      b.add(sandG, sandM, new THREE.Matrix4().makeTranslation(PARK[0], D0 + 0.012, PARK[2]));
      b.build(root);

      const vegDetail: 0 | 1 | 2 = ctx.quality === "preview" ? 2 : ctx.quality === "standard" ? 1 : 0;
      buildBridgeTown(resMgr, mats, root, sightLines(), vegDetail);

      // Stylized river shader
      const wNear = waterNear(resMgr);
      const wFar = waterFar(resMgr);
      WU = {
        wNearC: { value: new THREE.Color() },
        wMidC: { value: new THREE.Color() },
        wFarC: { value: new THREE.Color() },
        wCrest: { value: new THREE.Color() },
        wTrough: { value: new THREE.Color() },
        wGlint: { value: new THREE.Color() },
        wShade: { value: new THREE.Vector3(0.5, 0.56, 0.72) },
        wNearTex: { value: wNear },
        wFarTex: { value: wFar },
        wTime: { value: 0 },
      };
      const waterM = resMgr.trackMaterial(new THREE.MeshLambertMaterial({ color: 0xffffff }));
      waterM.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, WU);
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
          .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", WATER_DECL)
          .replace("#include <map_fragment>", WATER_COL)
          .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
          .replace(
            "#include <lights_fragment_end>",
            "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);"
          );
      };
      waterM.customProgramCacheKey = () => "bridgeRiver1";
      const wm = new THREE.Mesh(resMgr.trackGeometry(engineQuadUp(-900, 900, -30, 30, 1, 1, 0)), waterM);
      wm.receiveShadow = true;
      root.add(wm);

      // Deformable bridge deck, rails, chains, stays, flags
      deckTop = resMgr.trackGeometry(new THREE.BufferGeometry());
      deckTop.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NZ * 2 * 3), 3));
      deckTop.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(NZ * 2 * 3), 3));
      deckTop.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(ZS.flatMap((z) => [0, z / 2, 2.5, z / 2])), 2));
      const ti: number[] = [];
      for (let j = 0; j < NZ - 1; j++) {
        const a = j * 2;
        const c = j * 2 + 1;
        const d = (j + 1) * 2;
        const e = (j + 1) * 2 + 1;
        ti.push(a, d, e, a, e, c);
      }
      deckTop.setIndex(ti);

      deckSide = resMgr.trackGeometry(new THREE.BufferGeometry());
      deckSide.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NZ * 6 * 3), 3));
      const sn: number[] = [];
      const su: number[] = [];
      const si: number[] = [];
      ZS.forEach((z) => {
        sn.push(-1, 0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, -1, 0, 0, -1, 0);
        su.push(z / 3, 0, z / 3, 0.3, z / 3, 0, z / 3, 0.3, z / 3, 0, z / 3, 1.2);
      });
      for (let j = 0; j < NZ - 1; j++) {
        const A = (k: number) => j * 6 + k;
        const B = (k: number) => (j + 1) * 6 + k;
        si.push(A(0), A(1), B(1), A(0), B(1), B(0), A(2), B(2), B(3), A(2), B(3), A(3), A(4), A(5), B(5), A(4), B(5), B(4));
      }
      deckSide.setAttribute("normal", new THREE.Float32BufferAttribute(sn, 3));
      deckSide.setAttribute("uv", new THREE.Float32BufferAttribute(su, 2));
      deckSide.setIndex(si);

      const deckM = mats.lam("planksHD", () => ({ map: planksHD(resMgr) }));
      const sideM = mats.lam("deckSide", () => ({ map: beamHD(resMgr) }));
      for (const [g, m] of [
        [deckTop, deckM],
        [deckSide, sideM],
      ] as const) {
        const mesh = new THREE.Mesh(g, m);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        root.add(mesh);
      }

      const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
        const im = new THREE.InstancedMesh(resMgr.trackGeometry(g), m, n);
        im.castShadow = true;
        im.receiveShadow = true;
        im.frustumCulled = false;
        root.add(im);
        return im;
      };
      posts = inst(new THREE.BoxGeometry(0.11, 1.12, 0.11).translate(0, 0.56, 0), woodM, POSTS.length * 2);
      ribs = inst(new THREE.BoxGeometry(5.7, 0.26, 0.24), woodM, POSTS.length);
      const chainM = mats.lam("chainHD", () => ({ color: "#7a8490" }));
      hangers = inst(new THREE.CylinderGeometry(0.035, 0.035, 1, 5).translate(0, 0.5, 0), ironM, HANG.length * 2);

      const pen = new THREE.BufferGeometry();
      pen.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.17, 0, 0, 0.17, 0, -0.42, 0], 3));
      pen.computeVertexNormals();
      bunting = inst(pen, mats.lam("pennant", () => ({ side: THREE.DoubleSide })), FLAGS.length * 2);
      const cols = ["#d23b3b", "#f3d35a", "#3f6fb5", "#f7f1e1", "#2f8a4f"].map((c) => new THREE.Color(c));
      for (let i = 0; i < FLAGS.length * 2; i++) bunting.setColorAt(i, cols[i % 5]);

      rails = [
        [0.1, 0.1],
        [0.07, 0.07],
        [0.1, 0.1],
        [0.07, 0.07],
      ].map(([w, h]) => {
        const s = new Strand(resMgr, NZ, w, h, woodM, 3);
        root.add(s.mesh);
        return s;
      });
      chains = [0, 1].map(() => {
        const s = new Strand(resMgr, CZ.length, 0.14, 0.3, chainM, 2, true, true);
        root.add(s.mesh);
        return s;
      });
      stays = [0, 1, 2, 3].map(() => {
        const s = new Strand(resMgr, 18, 0.14, 0.3, chainM, 2, true, true);
        root.add(s.mesh);
        return s;
      });

      const half = resMgr.trackGeometry(new THREE.CylinderGeometry(0.075, 0.075, 0.31, 10).rotateZ(Math.PI / 2));
      boltA = new THREE.Mesh(half, steelM);
      boltB = new THREE.Mesh(half, steelM);
      eye = new THREE.Mesh(
        resMgr.trackGeometry(new THREE.TorusGeometry(0.17, 0.05, 8, 18).rotateY(Math.PI / 2)),
        steelM
      );
      for (const m of [boltA, boltB, eye]) {
        m.castShadow = true;
        root.add(m);
      }

      const flagM = mats.lam("flagM", () => ({ map: flagTex(resMgr), side: THREE.DoubleSide }));
      flags = [];
      for (const zc of [-27, 27]) {
        const f = new THREE.Mesh(resMgr.trackGeometry(new THREE.PlaneGeometry(1.7, 1.0, 12, 1)), flagM);
        f.position.set(0, 20.75, zc);
        f.castShadow = true;
        f.frustumCulled = false;
        flags.push(f);
        root.add(f);
      }

      const smokeT = resMgr.ctex("smoke", 256, 256, (g) => {
        const p = new Pen(g);
        for (const [x, y, r, c] of [
          [90, 150, 60, "#8f8d96"],
          [150, 120, 70, "#a3a1aa"],
          [170, 165, 55, "#8f8d96"],
          [120, 100, 50, "#b4b2ba"],
        ] as const) {
          p.ell(x, y, r, r * 0.85, c, 0);
        }
      });
      const smokeGeo = resMgr.trackGeometry(new THREE.PlaneGeometry(1, 1));
      smoke = [];
      for (const [top, n] of [
        [[-22, D0 + 30.6, -77], 7],
        [[-80, D0 + 24.6, 93], 6],
      ] as const) {
        for (let k = 0; k < n; k++) {
          const mat = resMgr.trackMaterial(
            new THREE.MeshLambertMaterial({ map: smokeT, transparent: true, depthWrite: false })
          );
          const m = new THREE.Mesh(smokeGeo, mat);
          m.layers.set(NOINK);
          smoke.push({ m, mat, top: top as unknown as V3, k: k / n });
          root.add(m);
        }
      }

      signGroup = new THREE.Group();
      const board = new THREE.Mesh(
        resMgr.trackGeometry(new THREE.PlaneGeometry(1.4, 1.04)),
        resMgr.trackMaterial(
          new THREE.MeshBasicMaterial({
            map: resMgr.ctex("sign", 700, 520, (g) => fxSign(new Pen(g))),
            alphaTest: 0.5,
            color: 0xe6e6e6,
          })
        )
      );
      board.layers.set(NOINK);
      board.position.set(SIGN_AT[0], D0 + 1.62, SIGN_AT[2] - 0.04);
      board.rotation.y = Math.PI;
      const back = new THREE.Mesh(resMgr.trackGeometry(new THREE.BoxGeometry(1.46, 1.1, 0.06)), woodM);
      back.position.set(SIGN_AT[0], D0 + 1.62, SIGN_AT[2]);
      signGroup.add(board, back);
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(resMgr.trackGeometry(new THREE.BoxGeometry(0.12, 2.15, 0.12)), woodM);
        p.position.set(SIGN_AT[0] + s * 0.52, D0 + 1.07, SIGN_AT[2] + 0.07);
        signGroup.add(p);
      }
      signGroup.traverse((o) => {
        o.castShadow = true;
        o.receiveShadow = true;
      });
      root.add(signGroup);

      const swingGeo = resMgr.trackGeometry(
        new THREE.PlaneGeometry(700 * SU_SWING, 2300 * SU_SWING).translate(0, -(1150 - 20) * SU_SWING, 0)
      );
      swing = new ActorSprite(root, swingGeo);

      // Foreground framing props (procedural cart and bush)
      const vegFactory = new VegFactory(resMgr, mats);
      fgs = [];
      for (const fg of FOREGROUND) {
        let obj: THREE.Object3D;
        if (fg.kind === "cart") {
          obj = buildHandCart(resMgr);
          obj.scale.setScalar(0.9);
        } else {
          const vb = new Batch(resMgr);
          obj = new THREE.Group();
          vegFactory.addVeg(vb, "bush", 0, 0, 0, fg.s, 919, vegDetail);
          vb.build(obj, false);
        }
        obj.position.set(...fg.pos);
        obj.rotation.y = fg.yaw;
        obj.visible = false;
        fgs.push({ o: obj, a: fg.a, b: fg.b });
        root.add(obj);
      }
    },

    update(ctx: SceneUpdateContext, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
      const f = ctx.frame;
      const id = ctx.shot.id;
      const t = f / BRIDGE_FPS;
      const s = BRIDGE_SHOTS[id - 1] ?? BRIDGE_SHOTS[0];
      const tau = s.tau(t);
      const b = bridgeState(id, t);
      const L = LIGHTS[s.light];

      const c = camAt(id, f);
      cam.position.set(...c.pos);
      cam.up.set(0, 1, 0);
      cam.lookAt(...c.look);
      cam.rotateZ(c.roll);
      cam.fov = c.fov;
      cam.near = 0.2;
      cam.far = 1500;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      cam.layers.enable(NOINK);

      const focus = V(...c.look);
      const dist = cam.position.distanceTo(focus);

      const K = LOOK[s.light];
      const sunDir = shotSun(id, s, L);
      hemi.color.set(L.sky);
      hemi.groundColor.set(L.ground);
      hemi.intensity = L.hemiI;
      sun.color.set(L.sunCol);
      sun.intensity = L.sunI;

      let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
      if (s.light === "golden") Rr = Math.max(Rr, 30);
      sun.position.copy(focus).addScaledVector(sunDir, 220);
      sun.target.position.copy(focus);
      const sc = sun.shadow.camera;
      sc.left = -Rr;
      sc.right = Rr;
      sc.top = Rr;
      sc.bottom = -Rr;
      sc.near = 20;
      sc.far = 480;
      sc.updateProjectionMatrix();
      sun.shadow.bias = L.bias;
      sun.shadow.normalBias = L.normalBias * (Rr / 12);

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

      const su = skyMat.uniforms;
      K.sky.c.forEach((h, i) => untone(h, su["c" + i].value as THREE.Color));
      const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
      (su.e.value as THREE.Vector4).set(e[1], e[2], e[3], e[4]);
      sky.position.copy(cam.position);
      untone(L.fog, fog.color);
      fog.near = L.fogNear;
      fog.far = L.fogFar;
      scene.fog = fog;
      scene.background = null;

      const showSun = s.light === "golden";
      sunDisc.visible = showSun;
      sunHalo.visible = showSun;
      if (showSun) {
        sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
        sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
        sunHalo.position.copy(sunDisc.position);
        sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
        (sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
      }

      for (let i = 0; i < clouds.length; i++) {
        const m = clouds[i];
        const mat = m.material as THREE.MeshBasicMaterial;
        m.lookAt(cam.position.x, m.position.y, cam.position.z);
        mat.map = cloudMaps[s.light][i % 4];
      }

      const wc = K.water;
      untone(wc.near, WU.wNearC.value as THREE.Color);
      untone(wc.mid, WU.wMidC.value as THREE.Color);
      untone(wc.far, WU.wFarC.value as THREE.Color);
      untone(wc.crest, WU.wCrest.value as THREE.Color);
      untone(wc.trough, WU.wTrough.value as THREE.Color);
      untone(wc.glint, WU.wGlint.value as THREE.Color);
      (WU.wShade.value as THREE.Vector3).set(...wc.shade);
      WU.wTime.value = t;

      for (const fg of fgs) fg.o.visible = f >= fg.a && f < fg.b && fg.a < s.b && fg.b > s.a;

      poseBridge(b, t, tau, id);
      signGroup.visible = id >= 14;
      for (const sm of smoke) {
        const u = (t * 0.11 + sm.k) % 1;
        const sz = 3 + u * 9;
        sm.m.position.set(sm.top[0] - u * 18, sm.top[1] + u * 13 + u * u * 4, sm.top[2] + u * 3);
        sm.m.scale.set(sz, sz, 1);
        sm.m.quaternion.copy(cam.quaternion);
        sm.mat.opacity = 0.85 * (1 - u) ** 1.2;
      }

      const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
      const st = stage(id, t, b, { pos: cam.position, right, sunDir });
      if (id === 8) {
        snapFx(tau, BOLT, st);
        splashFx(tau, st);
        if (tau > 33.1 && tau < SNAP) {
          creakFx(
            t,
            [
              [BOLT[0] + 0.3, BOLT[1] + 0.14, BOLT[2] - 0.12],
              [BOLT[0] - 0.32, BOLT[1] + 0.08, BOLT[2] - 0.12],
            ],
            st,
            0.3
          );
        }
      }
      if (id === 7 && t > 28.9) {
        const F = front(tau);
        creakFx(
          t,
          [3, 5.5, 8].map((dz) => [-2.7, chainY(F + dz, b) + 0.35, F + dz] as V3),
          st
        );
      }

      frustum.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      let ai = 0;
      const used: ActorSprite[] = [];
      for (const p of st.places) {
        const sc2 = p.scale ?? 1;
        if (
          p.geo !== "swing" &&
          !frustum.intersectsSphere(sph.set(v3.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))
        ) {
          continue;
        }
        const a = p.geo === "swing" && swing ? swing : getActor(ai++);
        const [w, h, k] = p.size ?? [300, 500, 0.5];
        a.r = pool.req(p.key, w, h, k, p.draw);
        a.mesh.visible = true;
        a.mesh.position.set(p.x, p.y, p.z);
        a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
        a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
        a.mesh.castShadow = p.geo === "swing" ? true : L.actorShadow;
        used.push(a);
      }
      for (let i = ai; i < actors.length; i++) actors[i].mesh.visible = false;
      if (swing && !used.includes(swing)) swing.mesh.visible = false;

      let fi = 0;
      const fused: FxSprite[] = [];
      for (const p of st.fx) {
        if (!frustum.intersectsSphere(sph.set(v3.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
        const e = getFx(fi++);
        e.r = pool.req(p.key, p.cw, p.ch, 1, p.draw);
        e.use(!!p.soft);
        e.mesh.visible = true;
        e.mesh.position.set(p.x, p.y, p.z);
        if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
        else {
          e.mesh.quaternion.copy(cam.quaternion);
          e.mesh.rotateZ(p.rot ?? 0);
        }
        e.mesh.scale.set(p.w, p.h, 1);
        fused.push(e);
      }
      for (let i = fi; i < fxs.length; i++) fxs[i].mesh.visible = false;

      pool.flush();
      for (const a of used) a.bind();
      for (const e of fused) e.bind();

      const dof = bridgeDofAt(f);
      return {
        focus: dof.focus ? dof.focus(f) : c.look,
        dofBlur: dof.cInf,
        grade: s.light,
      };
    },

    dispose() {
      pool.dispose();
      actors.forEach((a) => a.dispose());
      fxs.forEach((fx) => fx.dispose());
      swing?.dispose();
      actors = [];
      fxs = [];
      swing = null;
      sunCache.clear();
      fgs = [];
      flags = [];
      smoke = [];
      clouds = [];
      rails = [];
      chains = [];
      stays = [];
      if (root.parent) root.parent.remove(root);
      rmRef = null;
      void rmRef;
    },
  };
}
