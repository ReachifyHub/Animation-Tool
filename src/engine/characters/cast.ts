import * as THREE from "three";
import { NOINK } from "../render/ink";
import { blobMaterial, cardShade, CARD_K } from "../render/cardshade";
import { hashFloat } from "../core/DeterministicRandom";
import { Pen } from "./toon";

type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type SpriteReq = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };

const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { cv, tex, w, h };
};

export class SpritePool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: SpriteReq[] = [];

  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void): SpriteReq {
    const r: SpriteReq = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }

  flush(): void {
    const want = new Map<string, SpriteReq[]>();
    for (const r of this.reqs) {
      const l = want.get(r.key);
      if (l) l.push(r);
      else want.set(r.key, [r]);
    }
    for (const [key, e] of this.live) {
      if (!want.has(key)) {
        this.live.delete(key);
        this.free.push(e);
      }
    }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0];
        const i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, e.w, e.h);
        g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }

  dispose(): void {
    for (const e of this.live.values()) e.tex.dispose();
    for (const e of this.free) e.tex.dispose();
    this.live.clear();
    this.free = [];
    this.reqs = [];
  }
}

export const SU = 0.00216;
export const SU_SWING = 2.3 / 1830;

const makeBlankTex = (): THREE.CanvasTexture => {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 2;
  return new THREE.CanvasTexture(c);
};

export class ActorSprite {
  mesh: THREE.Mesh;
  mat: THREE.MeshLambertMaterial;
  dmat: THREE.MeshDepthMaterial;
  r: SpriteReq | null = null;
  private ownsGeo = false;
  private blank: THREE.CanvasTexture;

  constructor(parent: THREE.Object3D, geo?: THREE.BufferGeometry) {
    this.blank = makeBlankTex();
    let geometry = geo;
    if (!geometry) {
      geometry = new THREE.PlaneGeometry(600 * SU, 1000 * SU);
      geometry.translate(0, (975 - 500) * SU, 0);
      this.ownsGeo = true;
    }
    this.mat = cardShade(
      new THREE.MeshLambertMaterial({ map: this.blank, alphaTest: 0.5, side: THREE.DoubleSide })
    );
    this.mat.alphaToCoverage = false;
    this.dmat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: this.blank,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geometry, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => {
      const rt = r.getRenderTarget();
      CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920;
    };
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ";
    this.mesh.renderOrder = 1;
    this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }

  bind(): void {
    const t = this.r?.tex;
    if (t) {
      this.mat.map = t;
      this.dmat.map = t;
    }
  }

  dispose(): void {
    this.mesh.parent?.remove(this.mesh);
    if (this.ownsGeo) this.mesh.geometry.dispose();
    this.mat.dispose();
    this.dmat.dispose();
    this.blank.dispose();
  }
}

export class FxSprite {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  soft: THREE.MeshBasicMaterial;
  blob: THREE.MeshBasicMaterial;
  r: SpriteReq | null = null;
  private blank: THREE.CanvasTexture;
  private cardGeo: THREE.PlaneGeometry;

  constructor(parent: THREE.Object3D) {
    this.blank = makeBlankTex();
    this.cardGeo = new THREE.PlaneGeometry(1, 1);
    this.mat = new THREE.MeshBasicMaterial({ map: this.blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false;
    this.soft = new THREE.MeshBasicMaterial({
      map: this.blank,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.blob = blobMaterial(this.blank);
    this.mesh = new THREE.Mesh(this.cardGeo, this.mat);
    this.mesh.visible = false;
    this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }

  use(soft: boolean): void {
    this.mesh.material = soft ? this.soft : this.mat;
  }

  bind(): void {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      if (t.generateMipmaps) {
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        t.needsUpdate = true;
      }
      this.blob.map = t;
      this.mesh.material = this.blob;
      this.mesh.renderOrder = 0.5;
    } else {
      this.mat.map = t;
      this.soft.map = t;
      this.mesh.renderOrder = 0;
    }
  }

  dispose(): void {
    this.mesh.parent?.remove(this.mesh);
    this.cardGeo.dispose();
    this.mat.dispose();
    this.soft.dispose();
    this.blob.dispose();
    this.blank.dispose();
  }
}

export const LID = [0.5, 1, 1, 0.5];

/** Deterministic 4-frame blink + 2-frame anticipatory reaction before word beats */
export const lidAt = (
  t: number,
  fps: number,
  i: number,
  swaps: readonly number[] = []
): number => {
  const lead = 2 / fps;
  const f = Math.round(t * fps);
  for (const ts of swaps) {
    const k = f - Math.round((ts - lead) * fps) + 1;
    if (k >= 0 && k < 4) return LID[k];
  }
  let s = Math.round(-60 * hashFloat(i, 9));
  for (let n = 0; s <= f && n < 500; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hashFloat(i * 31 + n, 13));
  }
  return 0;
};

export const spriteTier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

export const light2D = (
  sunDir: THREE.Vector3,
  camRight: THREE.Vector3,
  mirror: boolean
): number => {
  const sx = sunDir.dot(camRight) * (mirror ? -1 : 1);
  const sy = -sunDir.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

export const viewOfPerson = (
  camPos: THREE.Vector3,
  camRight: THREE.Vector3,
  x: number,
  z: number,
  dx: number,
  dz: number
) => {
  const tx = camPos.x - x;
  const tz = camPos.z - z;
  const tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return {
    side: c < 0.57,
    mirror: dx * camRight.x + dz * camRight.z < 0,
    fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20,
  };
};
