import type { CamKey, CamState, DofKey, PartialCamShot, V3 } from "../core/types";

export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

export const smooth = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

export const easeOut = (u: number): number => 1 - (1 - clamp01(u)) ** 4;

/** Symmetric smootherstep camera glide (18-40f typical; attack == release) */
export const glide = (u: number): number => {
  const x = clamp01(u);
  return x * x * x * (x * (6 * x - 15) + 10);
};

export const linPiecewise = (pts: readonly [number, number][], x: number): number => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return pts[pts.length - 1][1];
};

export const mixCam = (a: CamState, b: CamState, k: number): CamState => ({
  pos: [
    a.pos[0] + (b.pos[0] - a.pos[0]) * k,
    a.pos[1] + (b.pos[1] - a.pos[1]) * k,
    a.pos[2] + (b.pos[2] - a.pos[2]) * k,
  ],
  look: [
    a.look[0] + (b.look[0] - a.look[0]) * k,
    a.look[1] + (b.look[1] - a.look[1]) * k,
    a.look[2] + (b.look[2] - a.look[2]) * k,
  ],
  fov: a.fov + (b.fov - a.fov) * k,
  roll: a.roll + (b.roll - a.roll) * k,
});

export const fullCam = (c: PartialCamShot): CamState => ({
  fov: 40,
  roll: 0,
  ...c,
});

export const runCam = (keys: readonly CamKey[], f: number): CamState => {
  let cur = fullCam(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut
      ? fullCam(k.s(f))
      : mixCam(cur, fullCam(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};

/** Continuous slow push-in factor since frame f0 (softly ramps into optional punch rate) */
export const pushK = (
  f: number,
  f0: number,
  rate = 0.0022,
  punch = 0,
  n = 35
): number => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) {
    for (let i = 0; i < Math.min(x, n); i++) {
      s +=
        (punch - rate) *
        Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
    }
  }
  return Math.exp(-s);
};

export const dolly = (
  pos: V3,
  look: V3,
  k: number,
  rest: Partial<CamState> = {}
): PartialCamShot => ({
  pos: [
    look[0] + (pos[0] - look[0]) * k,
    look[1] + (pos[1] - look[1]) * k,
    look[2] + (pos[2] - look[2]) * k,
  ],
  look,
  ...rest,
});

export const zoom = (
  pos: V3,
  look: V3,
  fov: number,
  k: number,
  rest: Partial<CamState> = {}
): PartialCamShot => ({
  pos,
  look,
  fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k),
  ...rest,
});

export const rolled =
  (s: (f: number) => PartialCamShot, roll: number) =>
  (f: number): PartialCamShot => ({ ...s(f), roll });

export interface KickEvent {
  timeSec: number;
  strength: number;
}

/** 7-frame alternating-sign impact kick decaying to 0 */
export const kickAt = (
  t: number,
  fps: number,
  kicks: readonly KickEvent[]
): number => {
  let a = 0;
  for (const k of kicks) {
    const n = Math.floor((t - k.timeSec) * fps + 1e-6);
    if (n >= 0 && n < 7) {
      a += k.strength * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
    }
  }
  return a;
};

export const applyImpactKick = (c: CamState, kickAmount: number): CamState => {
  if (!kickAmount) return c;
  const dx = c.look[0] - c.pos[0];
  const dy = c.look[1] - c.pos[1];
  const dz = c.look[2] - c.pos[2];
  const L = Math.hypot(dx, dy, dz) || 1;
  const h = Math.hypot(dx, dz) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * kickAmount;
  return {
    ...c,
    look: [
      c.look[0] - (dz / h) * m,
      c.look[1] + 0.6 * m,
      c.look[2] + (dx / h) * m,
    ],
    roll: c.roll + kickAmount * 0.004,
  };
};

export const keyEnd = (keys: readonly CamKey[], f: number): number => {
  let e = 0;
  for (const k of keys) {
    if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  }
  return Math.max(f, e);
};

export const dofAt = (
  table: readonly DofKey[],
  f: number
): { cInf: number; focus?: (f: number) => V3 } => {
  if (table.length === 0) return { cInf: 0 };
  let i = 0;
  while (i + 1 < table.length && f >= table[i + 1].f) i++;
  const d = table[i];
  const p = table[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
