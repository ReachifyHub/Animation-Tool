import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createRng, pick, randRange } from "../core/DeterministicRandom";
import { ResourceManager } from "../core/ResourceManager";
import { twoTone } from "../render/shade";
import { NOINK } from "../render/ink";

export const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const f32 = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
  const out = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) {
    for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
  }
  return new THREE.Float32BufferAttribute(out, a.itemSize);
};

export const quad = (
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  d: THREE.Vector3,
  u1 = 1,
  v1 = 1,
  u0 = 0,
  v0 = 0
): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
  g.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((v) => [v.x, v.y, v.z]), 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 2, 3, 4, 5].flatMap(() => [n.x, n.y, n.z]), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1], 2));
  return g;
};

export const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
  g.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c].flatMap((v) => [v.x, v.y, v.z]), 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 2].flatMap(() => [n.x, n.y, n.z]), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
  return g;
};

export const boxGeo = (
  min: THREE.Vector3,
  max: THREE.Vector3,
  tile = 0,
  bottom = false
): THREE.BufferGeometry => {
  const [x0, y0, z0] = [min.x, min.y, min.z];
  const [x1, y1, z1] = [max.x, max.y, max.z];
  const t = (a: number) => (tile ? a / tile : 1);
  const w = x1 - x0;
  const h = y1 - y0;
  const d = z1 - z0;
  const faces = [
    quad(V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1), t(w), t(h)),
    quad(V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0), t(w), t(h)),
    quad(V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0), t(d), t(h)),
    quad(V(x1, y0, z1), V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), t(d), t(h)),
    quad(V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0), t(w), t(d)),
  ];
  if (bottom) faces.push(quad(V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1), t(w), t(d)));
  const merged = mergeGeometries(faces, false);
  faces.forEach((f) => f.dispose());
  return merged;
};

export const beamBetween = (a: THREE.Vector3, b: THREE.Vector3, th: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(th, a.distanceTo(b), th);
  const m = new THREE.Matrix4().compose(
    a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()),
    V(1, 1, 1)
  );
  return g.applyMatrix4(m);
};

export const quadUp = (
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  u: number,
  v: number,
  y = 0
): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3)
  );
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
};

/** Material registry scoped to a ResourceManager */
export class MatLibrary {
  private mats = new Map<string, THREE.Material>();
  readonly chainMats = new WeakSet<THREE.Material>();

  constructor(private rm: ResourceManager) {}

  lam(key: string, make: () => THREE.MeshLambertMaterialParameters): THREE.MeshLambertMaterial {
    let m = this.mats.get(key) as THREE.MeshLambertMaterial | undefined;
    if (!m) {
      if (key === "chainHD") {
        const c = twoTone(new THREE.MeshPhongMaterial({ color: "#7a8490", specular: "#6c727b", shininess: 30 }));
        this.chainMats.add(c);
        m = c as unknown as THREE.MeshLambertMaterial;
      } else {
        m = twoTone(new THREE.MeshLambertMaterial(make()));
      }
      this.rm.trackMaterial(m);
      this.mats.set(key, m);
    }
    return m;
  }

  trackChain(mat: THREE.Material): void {
    this.chainMats.add(mat);
  }
}

/** Collects static geometry per material and merges into single static meshes tracked by ResourceManager */
export class Batch {
  private g = new Map<THREE.Material, THREE.BufferGeometry[]>();

  constructor(private rm: ResourceManager) {}

  add(geo: THREE.BufferGeometry, mat: THREE.Material, m?: THREE.Matrix4, disposeSrc = true): void {
    const src = geo.index ? geo.toNonIndexed() : geo;
    const x = new THREE.BufferGeometry();
    x.setAttribute("position", f32(src.attributes.position));
    if (src.attributes.normal) x.setAttribute("normal", f32(src.attributes.normal));
    else x.computeVertexNormals();
    x.setAttribute(
      "uv",
      src.attributes.uv
        ? f32(src.attributes.uv)
        : new THREE.Float32BufferAttribute(new Float32Array(src.attributes.position.count * 2), 2)
    );
    if (m) x.applyMatrix4(m);
    const list = this.g.get(mat);
    if (list) list.push(x);
    else this.g.set(mat, [x]);
    if (src !== geo) src.dispose();
    if (disposeSrc && !this.sharedGeos.has(geo)) geo.dispose();
  }

  private sharedGeos = new Set<THREE.BufferGeometry>();
  markShared<T extends THREE.BufferGeometry>(geo: T): T {
    this.sharedGeos.add(geo);
    this.rm.trackGeometry(geo);
    return geo;
  }

  addObject(o: THREE.Object3D, m: THREE.Matrix4, fallbackMat: THREE.Material): void {
    o.updateMatrixWorld(true);
    o.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      this.add(mesh.geometry, mat ?? fallbackMat, new THREE.Matrix4().multiplyMatrices(m, mesh.matrixWorld), false);
    });
  }

  build(parent: THREE.Object3D, cast = true): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    for (const [mat, list] of this.g) {
      const merged = this.rm.trackGeometry(mergeGeometries(list, false));
      list.forEach((piece) => piece.dispose());
      const mesh = new THREE.Mesh(merged, this.rm.trackMaterial(mat));
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
      meshes.push(mesh);
    }
    this.g.clear();
    return meshes;
  }
}

const LNS = 16;
const LNR = 6;
type LinkT = { p: Float32Array; n: Float32Array; idx: number[]; pitch: number };

const linkTemplate = (h: number): LinkT => {
  const ow = h * 0.85;
  const rb = ow * 0.14;
  const ol = ow * 1.62;
  const rc = ow / 2 - rb;
  const hl = ol / 2 - rb - rc;
  const p = new Float32Array(LNS * LNR * 3);
  const n = new Float32Array(LNS * LNR * 3);
  const idx: number[] = [];
  for (let j = 0; j < LNS; j++) {
    const th = (2 * Math.PI * (j + 0.5)) / LNS;
    const nx = Math.cos(th);
    const ny = Math.sin(th);
    const cx = rc * nx + Math.sign(nx) * hl;
    const cy = rc * ny;
    for (let k = 0; k < LNR; k++) {
      const ph = (2 * Math.PI * k) / LNR;
      const cp = Math.cos(ph);
      const sp = Math.sin(ph);
      const o = (j * LNR + k) * 3;
      p[o] = cx + rb * cp * nx;
      p[o + 1] = cy + rb * cp * ny;
      p[o + 2] = rb * sp;
      n[o] = cp * nx;
      n[o + 1] = cp * ny;
      n[o + 2] = sp;
      const a = j * LNR + k;
      const b = j * LNR + ((k + 1) % LNR);
      const c = ((j + 1) % LNS) * LNR + ((k + 1) % LNR);
      const d = ((j + 1) % LNS) * LNR + k;
      idx.push(a, d, c, a, c, b);
    }
  }
  return { p, n, idx, pitch: ol - 4 * rb };
};

export class Strand {
  mesh: THREE.Mesh;
  private pos: Float32Array;
  private nor: Float32Array;
  private uv: Float32Array;
  private lt: LinkT | null = null;
  private maxLinks = 0;
  private T = new THREE.Vector3();
  private S = new THREE.Vector3();
  private N = new THREE.Vector3();

  constructor(
    rm: ResourceManager,
    public n: number,
    public w: number,
    public h: number,
    mat: THREE.Material,
    public tile = 1,
    cast = true,
    isChain = false
  ) {
    const g = rm.trackGeometry(new THREE.BufferGeometry());
    if (isChain) {
      const lt = (this.lt = linkTemplate(h));
      const nv = LNS * LNR;
      this.maxLinks = 440;
      this.pos = new Float32Array(this.maxLinks * nv * 3);
      this.nor = new Float32Array(this.maxLinks * nv * 3);
      this.uv = new Float32Array(this.maxLinks * nv * 2);
      const idx = new Uint32Array(this.maxLinks * lt.idx.length);
      for (let l = 0; l < this.maxLinks; l++) {
        for (let i = 0; i < lt.idx.length; i++) idx[l * lt.idx.length + i] = lt.idx[i] + l * nv;
      }
      g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(this.nor, 3));
      g.setAttribute("uv", new THREE.BufferAttribute(this.uv, 2));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.setDrawRange(0, 0);
    } else {
      this.pos = new Float32Array(n * 12);
      this.nor = new Float32Array(n * 12);
      this.uv = new Float32Array(n * 8);
      g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(this.nor, 3));
      g.setAttribute("uv", new THREE.BufferAttribute(this.uv, 2));
      const idx: number[] = [];
      for (let i = 0; i < n - 1; i++) {
        for (let k = 0; k < 4; k++) {
          const a = i * 4 + k;
          const b = i * 4 + ((k + 1) % 4);
          const c = (i + 1) * 4 + ((k + 1) % 4);
          const d = (i + 1) * 4 + k;
          idx.push(a, b, c, a, c, d);
        }
      }
      g.setIndex(idx);
    }
    this.mesh = new THREE.Mesh(g, rm.trackMaterial(mat));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = cast;
    this.mesh.receiveShadow = true;
  }

  private setLinks(pts: THREE.Vector3[], lt: LinkT) {
    const { T, S, N } = this;
    const nv = LNS * LNR;
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const total = cum[cum.length - 1];
    const count = Math.max(0, Math.min(this.maxLinks, Math.floor(total / lt.pitch)));
    const s0 = (total - (count - 1) * lt.pitch) / 2;
    let seg = 1;
    for (let l = 0; l < count; l++) {
      const s = s0 + l * lt.pitch;
      while (seg < pts.length - 1 && cum[seg] < s) seg++;
      const a = pts[seg - 1];
      const b = pts[seg];
      const u = (s - cum[seg - 1]) / Math.max(1e-6, cum[seg] - cum[seg - 1]);
      const px = a.x + (b.x - a.x) * u;
      const py = a.y + (b.y - a.y) * u;
      const pz = a.z + (b.z - a.z) * u;
      T.subVectors(b, a).normalize();
      S.set(-T.z, 0, T.x);
      if (S.lengthSq() < 1e-6) S.set(1, 0, 0);
      S.normalize();
      N.crossVectors(S, T).normalize();
      const odd = l % 2 === 1;
      const yx = odd ? S.x : N.x;
      const yy = odd ? S.y : N.y;
      const yz = odd ? S.z : N.z;
      const zx = odd ? -N.x : S.x;
      const zy = odd ? -N.y : S.y;
      const zz = odd ? -N.z : S.z;
      const base = l * nv * 3;
      for (let v = 0; v < nv * 3; v += 3) {
        const x = lt.p[v];
        const y = lt.p[v + 1];
        const z = lt.p[v + 2];
        const o = base + v;
        this.pos[o] = px + T.x * x + yx * y + zx * z;
        this.pos[o + 1] = py + T.y * x + yy * y + zy * z;
        this.pos[o + 2] = pz + T.z * x + yz * y + zz * z;
        const nx = lt.n[v];
        const ny = lt.n[v + 1];
        const nz = lt.n[v + 2];
        this.nor[o] = T.x * nx + yx * ny + zx * nz;
        this.nor[o + 1] = T.y * nx + yy * ny + zy * nz;
        this.nor[o + 2] = T.z * nx + yz * ny + zz * nz;
      }
    }
    const g = this.mesh.geometry;
    g.setDrawRange(0, count * lt.idx.length);
    g.attributes.position.needsUpdate = true;
    g.attributes.normal.needsUpdate = true;
  }

  set(pts: THREE.Vector3[]): void {
    if (this.lt) {
      this.setLinks(pts, this.lt);
      return;
    }
    const { T, S, N } = this;
    let len = 0;
    for (let i = 0; i < this.n; i++) {
      const p = pts[Math.min(i, pts.length - 1)];
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      T.subVectors(b, a).normalize();
      S.crossVectors(T, V(0, 1, 0));
      if (S.lengthSq() < 1e-6) S.set(1, 0, 0);
      S.normalize();
      N.crossVectors(S, T).normalize();
      if (i) len += p.distanceTo(pts[Math.min(i - 1, pts.length - 1)]);
      for (let k = 0; k < 4; k++) {
        const sx = k === 0 || k === 3 ? -1 : 1;
        const sy = k < 2 ? -1 : 1;
        const j = (i * 4 + k) * 3;
        this.pos[j] = p.x + (S.x * sx * this.w) / 2 + (N.x * sy * this.h) / 2;
        this.pos[j + 1] = p.y + (S.y * sx * this.w) / 2 + (N.y * sy * this.h) / 2;
        this.pos[j + 2] = p.z + (S.z * sx * this.w) / 2 + (N.z * sy * this.h) / 2;
        const nx = S.x * sx + N.x * sy;
        const ny = S.y * sx + N.y * sy;
        const nz = S.z * sx + N.z * sy;
        const nl = Math.hypot(nx, ny, nz) || 1;
        this.nor[j] = nx / nl;
        this.nor[j + 1] = ny / nl;
        this.nor[j + 2] = nz / nl;
        this.uv[(i * 4 + k) * 2] = k / 4;
        this.uv[(i * 4 + k) * 2 + 1] = len / this.tile;
      }
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.normal.needsUpdate = true;
    g.attributes.uv.needsUpdate = true;
  }
}

export type Ray = { o: THREE.Vector3; d: THREE.Vector3; len: number; core: boolean };

export const inTheWay = (
  sight: readonly Ray[],
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  coreOnly = false
): boolean => {
  for (const { o, d, len, core } of sight) {
    if (coreOnly && !core) continue;
    let t0 = 0;
    let t1 = len;
    for (const [oo, dd, a, b] of [
      [o.x, d.x, x0, x1],
      [o.y, d.y, y0, y1],
      [o.z, d.z, z0, z1],
    ]) {
      if (Math.abs(dd) < 1e-9) {
        if (oo < a || oo > b) t0 = Infinity;
        continue;
      }
      const ta = (a - oo) / dd;
      const tb = (b - oo) / dd;
      t0 = Math.max(t0, Math.min(ta, tb));
      t1 = Math.min(t1, Math.max(ta, tb));
    }
    if (t0 <= t1) return true;
  }
  return false;
};

export type VegKind = "round" | "fat" | "tall" | "cone" | "bush" | "hedge";

export const VEG_KIND_MAP: Record<string, VegKind> = {
  tree_oak: "round",
  tree_default: "round",
  tree_detailed: "round",
  tree_fat: "fat",
  "tree-high-round": "tall",
  tree: "tall",
  tree_cone: "cone",
  plant_bushLarge: "bush",
  plant_bushDetailed: "bush",
  plant_bush: "bush",
  hedge: "hedge",
};

const LEAF = ["#5aa83c", "#4c9a37", "#69b545", "#55a243", "#3f8f3c"];

export class VegFactory {
  private geos = new Map<string, THREE.BufferGeometry>();

  constructor(private rm: ResourceManager, private mats: MatLibrary) {}

  private leafTex(i: number) {
    return this.rm.ctex("leafHD_" + i, 256, 128, (g, r) => {
      const base = new THREE.Color(LEAF[i % LEAF.length]);
      const top = base.clone().offsetHSL(0.012, 0.03, 0.08);
      const bot = base.clone().offsetHSL(-0.015, 0.0, -0.08);
      const gr = g.createLinearGradient(0, 0, 0, 128);
      gr.addColorStop(0, "#" + top.getHexString());
      gr.addColorStop(0.42, "#" + base.getHexString());
      gr.addColorStop(1, "#" + bot.getHexString());
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 128);
      for (let k = 0; k < 46; k++) {
        const x = r() * 256;
        const y = 10 + r() * 108;
        const rad = 5 + r() * 9;
        const light = y < 64 ? r() < 0.7 : r() < 0.25;
        for (const ox of [-256, 0, 256]) {
          g.strokeStyle = light ? "rgba(225,255,170,0.22)" : "rgba(20,70,30,0.2)";
          g.lineWidth = 2.5;
          g.lineCap = "round";
          g.beginPath();
          g.arc(x + ox, y + rad * 0.6, rad, Math.PI * 1.15, Math.PI * 1.85);
          g.stroke();
        }
      }
    });
  }

  private lobeGeo(q: number): THREE.BufferGeometry {
    const k = "lobe" + q;
    let g = this.geos.get(k);
    if (!g) {
      g = this.rm.trackGeometry(new THREE.SphereGeometry(1, [20, 14, 10][q], [14, 10, 7][q]));
      this.geos.set(k, g);
    }
    return g;
  }

  private trunkGeo(): THREE.BufferGeometry {
    let g = this.geos.get("trunk");
    if (!g) {
      g = this.rm.trackGeometry(new THREE.CylinderGeometry(0.6, 1, 1, 10, 1, true).translate(0, 0.5, 0));
      this.geos.set("trunk", g);
    }
    return g;
  }

  private hedgeGeo(): THREE.BufferGeometry {
    let g = this.geos.get("hedge");
    if (!g) {
      g = this.rm.trackGeometry(new THREE.BoxGeometry(1, 1, 1, 18, 10, 10));
      const p = g.attributes.position as THREE.BufferAttribute;
      const n = g.attributes.normal as THREE.BufferAttribute;
      const R = [0.106, 0.29, 0.385];
      const v = new THREE.Vector3();
      const e = new THREE.Vector3();
      const q = [0, 0, 0];
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        for (let a = 0; a < 3; a++) {
          const c = v.getComponent(a);
          const lim = a === 1 && c < 0 ? 0.5 : 0.5 - R[a];
          q[a] = THREE.MathUtils.clamp(c, -lim, lim);
          e.setComponent(a, (c - q[a]) / R[a]);
        }
        const L = e.length();
        if (L < 1e-6) continue;
        e.divideScalar(L);
        p.setXYZ(i, q[0] + e.x * R[0], q[1] + e.y * R[1], q[2] + e.z * R[2]);
        const nn = new THREE.Vector3(e.x / R[0], e.y / R[1], e.z / R[2]).normalize();
        n.setXYZ(i, nn.x, nn.y, nn.z);
      }
      g.translate(0, 0.5, 0);
      this.geos.set("hedge", g);
    }
    return g;
  }

  addVeg(
    b: Batch,
    k: VegKind,
    x: number,
    y: number,
    z: number,
    h: number,
    seed: number,
    q = 0
  ): void {
    const r = createRng(Math.abs(Math.floor(seed)) % 200000 + 7);
    const leafIdx = k === "cone" ? 4 : k === "hedge" ? 1 : Math.floor(r() * 4);
    const leaf = this.mats.lam("leafHD_" + leafIdx, () => ({ map: this.leafTex(leafIdx) }));
    const bark = this.mats.lam("barkHD", () => ({ color: "#8f5d3b" }));
    const lobe = b.markShared(this.lobeGeo(q));
    const trunk = b.markShared(this.trunkGeo());
    const hedge = b.markShared(this.hedgeGeo());
    const yaw = r() * 6.28;
    const yawQ = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a);
    const put = (px: number, py: number, pz: number, rad: number, sy = 0.9) =>
      b.add(lobe, leaf, new THREE.Matrix4().compose(V(x + px, y + py, z + pz), yawQ(r() * 6.28), V(rad, rad * sy, rad)), false);
    const putTrunk = (th: number, tr: number) =>
      b.add(trunk, bark, new THREE.Matrix4().compose(V(x, y - 0.15, z), yawQ(yaw), V(tr, th + 0.15, tr)), false);
    const ring = (n: number, dist: number, r0: number, r1: number, cy: number, dy: number) => {
      const a0 = r() * 6.28;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i * 6.28) / n + randRange(r, -0.35, 0.35);
        const dd = dist * randRange(r, 0.85, 1.12);
        put(Math.cos(a) * dd, cy + randRange(r, -dy, dy), Math.sin(a) * dd, randRange(r, r0, r1));
      }
    };

    if (k === "round" || k === "fat") {
      const f = k === "fat";
      putTrunk((f ? 0.4 : 0.48) * h, 0.055 * h);
      const cy = (f ? 0.58 : 0.64) * h;
      put(0, cy, 0, (f ? 0.29 : 0.26) * h);
      ring(f ? 5 : 4, (f ? 0.22 : 0.18) * h, (f ? 0.19 : 0.17) * h, (f ? 0.23 : 0.21) * h, cy - 0.05 * h, 0.04 * h);
      put(randRange(r, -0.05, 0.05) * h, cy + (f ? 0.15 : 0.17) * h, randRange(r, -0.05, 0.05) * h, (f ? 0.19 : 0.17) * h);
    } else if (k === "tall") {
      putTrunk(0.34 * h, 0.045 * h);
      put(0, 0.47 * h, 0, 0.17 * h, 1.3);
      put(randRange(r, -0.03, 0.03) * h, 0.65 * h, randRange(r, -0.03, 0.03) * h, 0.15 * h, 1.3);
      put(0, 0.82 * h, 0, 0.11 * h, 1.25);
      ring(3, 0.1 * h, 0.1 * h, 0.12 * h, 0.55 * h, 0.06 * h);
    } else if (k === "cone") {
      putTrunk(0.2 * h, 0.05 * h);
      put(0, 0.3 * h, 0, 0.26 * h, 0.62);
      put(0, 0.5 * h, 0, 0.2 * h, 0.66);
      put(0, 0.68 * h, 0, 0.14 * h, 0.75);
      put(0, 0.84 * h, 0, 0.08 * h, 1.0);
    } else if (k === "bush") {
      put(0, 0.46 * h, 0, 0.5 * h);
      ring(3, 0.42 * h, 0.32 * h, 0.38 * h, 0.32 * h, 0.04 * h);
    } else {
      b.add(hedge, leaf, new THREE.Matrix4().compose(V(x, y - 0.06, z), new THREE.Quaternion(), V(3.3, h + 0.06, Math.max(0.9, h * 0.78))), false);
    }
  }
}

export const addGridFloor = (
  rm: ResourceManager,
  parent: THREE.Object3D,
  size = 180,
  color = "#496a94",
  divisions = 45
) => {
  const grid = new THREE.GridHelper(size, divisions, color, color);
  grid.position.y = 0.01;
  grid.layers.set(NOINK);
  rm.trackObject(grid);
  parent.add(grid);
  return grid;
};

export const createGroundPlane = (
  rm: ResourceManager,
  width: number,
  depth: number,
  mat: THREE.Material,
  y = 0,
  repeatX = 1,
  repeatY = 1
) => {
  const g = rm.trackGeometry(quadUp(-width / 2, width / 2, -depth / 2, depth / 2, repeatX, repeatY, y));
  const m = new THREE.Mesh(g, rm.trackMaterial(mat));
  m.receiveShadow = true;
  return m;
};

export const pickDeterministic = <T,>(r: () => number, list: readonly T[]): T => pick(r, list);
