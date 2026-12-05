import * as THREE from "three";
import { createRng, hashSeed } from "./DeterministicRandom";

export interface CanvasTexOptions {
  colorSpace?: THREE.ColorSpace;
  anisotropy?: number;
  wrap?: THREE.Wrapping;
  repeatX?: number;
  repeatY?: number;
  generateMipmaps?: boolean;
  minFilter?: THREE.MinificationTextureFilter;
}

/**
 * Tracks all Three.js geometries, materials, textures, render targets, and cached CanvasTextures
 * created during a scene session and disposes them cleanly on unmount or re-init.
 */
export class ResourceManager {
  private geometries = new Set<THREE.BufferGeometry>();
  private materials = new Set<THREE.Material>();
  private textures = new Set<THREE.Texture>();
  private targets = new Set<THREE.WebGLRenderTarget>();
  private canvasCache = new Map<string, THREE.CanvasTexture>();
  private customDisposables = new Set<{ dispose: () => void }>();

  trackGeometry<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.add(g);
    return g;
  }

  trackMaterial<T extends THREE.Material>(m: T): T {
    this.materials.add(m);
    return m;
  }

  trackTexture<T extends THREE.Texture>(t: T): T {
    this.textures.add(t);
    return t;
  }

  trackTarget<T extends THREE.WebGLRenderTarget>(rt: T): T {
    this.targets.add(rt);
    return rt;
  }

  trackDisposable<T extends { dispose: () => void }>(d: T): T {
    this.customDisposables.add(d);
    return d;
  }

  trackObject(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) {
        this.geometries.add(mesh.geometry);
      }
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => this.trackMaterialWithMaps(m));
      } else if (mat) {
        this.trackMaterialWithMaps(mat);
      }
    });
  }

  private trackMaterialWithMaps(mat: THREE.Material): void {
    this.materials.add(mat);
    const std = mat as THREE.MeshStandardMaterial;
    const maps = [
      std.map,
      std.normalMap,
      std.roughnessMap,
      std.metalnessMap,
      std.emissiveMap,
      std.aoMap,
      std.alphaMap,
    ];
    for (const tex of maps) {
      if (tex) this.textures.add(tex);
    }
  }

  ctex(
    key: string,
    w: number,
    h: number,
    draw: (g: CanvasRenderingContext2D, r: () => number) => void,
    opts: CanvasTexOptions = {}
  ): THREE.CanvasTexture {
    const existing = this.canvasCache.get(key);
    if (existing) return existing;

    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d");
    if (!ctx) {
      throw new Error(`Failed to acquire 2D context for texture '${key}'`);
    }
    draw(ctx, createRng(hashSeed(key)));

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = opts.colorSpace ?? THREE.SRGBColorSpace;
    tex.anisotropy = opts.anisotropy ?? 8;
    const wrap = opts.wrap ?? THREE.RepeatWrapping;
    tex.wrapS = wrap;
    tex.wrapT = wrap;
    if (opts.repeatX !== undefined || opts.repeatY !== undefined) {
      tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
    }
    if (opts.generateMipmaps === false) {
      tex.generateMipmaps = false;
      tex.minFilter = opts.minFilter ?? THREE.LinearFilter;
    }
    tex.needsUpdate = true;
    this.canvasCache.set(key, tex);
    this.textures.add(tex);
    return tex;
  }

  rep(t: THREE.Texture, x: number, y: number): THREE.Texture {
    const c = t.clone();
    c.repeat.set(x, y);
    c.needsUpdate = true;
    this.textures.add(c);
    return c;
  }

  disposeAll(): void {
    for (const g of this.geometries) g.dispose();
    this.geometries.clear();

    for (const m of this.materials) m.dispose();
    this.materials.clear();

    for (const t of this.textures) t.dispose();
    this.textures.clear();
    this.canvasCache.clear();

    for (const rt of this.targets) rt.dispose();
    this.targets.clear();

    for (const d of this.customDisposables) d.dispose();
    this.customDisposables.clear();
  }

  stats(): {
    geometries: number;
    materials: number;
    textures: number;
    targets: number;
  } {
    return {
      geometries: this.geometries.size,
      materials: this.materials.size,
      textures: this.textures.size,
      targets: this.targets.size,
    };
  }
}
