import * as THREE from "three";
import { hashFloat } from "../core/DeterministicRandom";
import { ResourceManager } from "../core/ResourceManager";
import { NOINK } from "../render/ink";
import type { V3 } from "../core/types";

export type ParticleKind =
  | "sparks"
  | "smoke"
  | "dust"
  | "rain"
  | "snow"
  | "steam"
  | "bubbles";

export interface ParticleEmitterConfig {
  kind: ParticleKind;
  origin: V3;
  count?: number;
  spread?: V3;
  speed?: number;
  size?: number;
  color?: string;
  loopSec?: number;
  seed?: number;
}

const DEFAULT_COLORS: Record<ParticleKind, string> = {
  sparks: "#ffd166",
  smoke: "#9aa0a8",
  dust: "#d9cbb3",
  rain: "#b6dcff",
  snow: "#f6fbff",
  steam: "#eef4fa",
  bubbles: "#d8f3ff",
};

/**
 * Deterministic frame-based InstancedMesh particle emitter.
 * Zero Math.random(), zero Date.now(), lives on NOINK layer, and reuses matrix buffers with zero per-frame allocations.
 */
export class ParticleEmitter {
  readonly mesh: THREE.InstancedMesh;
  private count: number;
  private dummy = new THREE.Object3D();
  private cfg: Required<ParticleEmitterConfig>;

  constructor(rm: ResourceManager, parent: THREE.Object3D, config: ParticleEmitterConfig) {
    this.cfg = {
      kind: config.kind,
      origin: config.origin,
      count: config.count ?? 48,
      spread: config.spread ?? [3, 4, 3],
      speed: config.speed ?? 1.2,
      size: config.size ?? (config.kind === "rain" ? 0.04 : 0.16),
      color: config.color ?? DEFAULT_COLORS[config.kind],
      loopSec: config.loopSec ?? 2.4,
      seed: config.seed ?? 17,
    };
    this.count = this.cfg.count;

    const geo =
      this.cfg.kind === "rain"
        ? rm.trackGeometry(new THREE.BoxGeometry(0.03, 0.55, 0.03))
        : this.cfg.kind === "sparks"
        ? rm.trackGeometry(new THREE.OctahedronGeometry(0.08, 0))
        : rm.trackGeometry(new THREE.SphereGeometry(0.5, 8, 6));

    const mat = rm.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: this.cfg.color,
        transparent: true,
        opacity: this.cfg.kind === "smoke" || this.cfg.kind === "steam" ? 0.55 : 0.85,
        depthWrite: false,
      })
    );

    this.mesh = new THREE.InstancedMesh(geo, mat, this.count);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }

  update(timeSec: number, active = true): void {
    this.mesh.visible = active;
    if (!active) return;

    const { kind, origin, spread, speed, size, loopSec, seed } = this.cfg;
    const [ox, oy, oz] = origin;
    const [sx, sy, sz] = spread;

    for (let i = 0; i < this.count; i++) {
      const h0 = hashFloat(i + seed, 1);
      const h1 = hashFloat(i + seed, 2);
      const h2 = hashFloat(i + seed, 3);
      const h3 = hashFloat(i + seed, 4);
      const u = ((timeSec * speed) / loopSec + h0) % 1;

      let x = ox + (h1 - 0.5) * sx;
      let y = oy;
      let z = oz + (h2 - 0.5) * sz;
      let sc = size;

      if (kind === "smoke" || kind === "steam") {
        y = oy + u * sy * 1.4;
        x += (h1 - 0.5) * sx * (0.4 + u * 1.2) + Math.sin(u * 6 + h3 * 6) * 0.25;
        z += (h2 - 0.5) * sz * (0.4 + u * 1.2);
        sc = size * (0.6 + u * 2.2) * (1 - u * 0.4);
      } else if (kind === "sparks") {
        const vx = (h1 - 0.5) * sx * 2.2;
        const vy = 1.5 + h3 * sy * 1.5;
        const vz = (h2 - 0.5) * sz * 2.2;
        x = ox + vx * u;
        y = Math.max(0, oy + vy * u - 4.9 * u * u * 0.45);
        z = oz + vz * u;
        sc = size * (1 - u * 0.85);
      } else if (kind === "rain") {
        y = oy + sy * (1 - u);
        sc = size * 4;
      } else if (kind === "snow") {
        y = oy + sy * (1 - u);
        x += Math.sin(timeSec * 1.6 + i) * 0.5;
        z += Math.cos(timeSec * 1.2 + i) * 0.5;
        sc = size * 0.6;
      } else if (kind === "bubbles") {
        y = oy + u * sy;
        x += Math.sin(u * 8 + i) * 0.18;
        sc = size * (0.5 + 0.5 * Math.sin(u * Math.PI));
      } else {
        // dust drift
        x += Math.sin(timeSec * 0.5 + h1 * 12) * 0.4;
        y = oy + h3 * sy + Math.cos(timeSec * 0.4 + h2 * 10) * 0.25;
        sc = size * (0.5 + 0.5 * Math.sin(u * Math.PI));
      }

      this.dummy.position.set(x, y, z);
      this.dummy.scale.setScalar(Math.max(0.001, sc));
      this.dummy.rotation.set(h1 * 3, u * 4, h2 * 3);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
