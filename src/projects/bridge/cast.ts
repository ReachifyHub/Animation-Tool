import * as THREE from "three";
import { hashFloat } from "@engine/core/DeterministicRandom";
import {
  light2D,
  lidAt,
  spriteTier,
  SU,
  viewOfPerson,
} from "@engine/characters/cast";
import {
  bodyFront,
  bodySide,
  fxBurst,
  fxContact,
  fxCreak,
  fxDrum,
  fxNote,
  fxPlank,
  fxRing,
  fxShadow,
  fxSplash,
  fxStars,
  KID,
  OFFICER,
  PARENT,
  Pen,
  soldier,
  swingKid,
  townsfolk,
  type Expr,
  type FrontOpts,
  type Outfit,
  type SideOpts,
} from "@engine/characters/toon";
import {
  BRIDGE_FPS,
  BRIDGE_SHOTS,
  COUNT,
  D0,
  DROP0,
  DROP1,
  DROP_H,
  FILES,
  PARK,
  ROW_GAP,
  SNAP,
  clamp01,
  deckY,
  dropU,
  dropW,
  front,
  marchPhase,
  shapeZ,
  smooth,
  stomp,
  type BridgeState,
} from "./story";
import type { V3 } from "@engine/core/types";

export interface Place {
  key: string;
  draw: (p: Pen) => void;
  x: number;
  y: number;
  z: number;
  scale?: number;
  mirror?: boolean;
  yaw?: number;
  geo?: "body" | "swing";
  roll?: number;
  size?: [number, number, number];
}

export interface FxPlace {
  key: string;
  cw: number;
  ch: number;
  draw: (p: Pen) => void;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  flat?: boolean;
  rot?: number;
  soft?: boolean;
}

export interface CamInfo {
  pos: THREE.Vector3;
  right: THREE.Vector3;
  sunDir: THREE.Vector3;
}

export interface Stage {
  places: Place[];
  fx: FxPlace[];
}

const hh = (i: number, s = 0) => hashFloat(i, s);
const q = (v: number, n = 120) => Math.round(v * n) / n;

const SOLDIER = [0, 1, 2, 3].map((v) => soldier(v));
const BARE = [0, 1, 2, 3].map((v) => soldier(v, { hat: null }));
const FOLK = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));
const vOf = (i: number) => (i * 7 + (i >> 2)) % 4;
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;

const LEAD = 2 / BRIDGE_FPS;
const SWAPS: Record<number, number[]> = {
  4: [16.17, 17.3],
  5: [19.48, 20.6],
  6: [21.9, 23.7],
  7: [29.4, 30.6],
  8: [SNAP],
};

const fkey = (o: object) =>
  JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

const tmp = new THREE.Vector3();

type Who = { i: number; o: Outfit; okey: string };

const person = (
  cam: CamInfo,
  who: Who,
  x: number,
  y: number,
  z: number,
  view: { side: boolean; mirror: boolean },
  fo: FrontOpts,
  so: SideOpts,
  scale = 1
): Place => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = spriteTier(d);
  const mirror = view.side && view.mirror;
  const light = light2D(cam.sunDir, cam.right, mirror);
  const seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed };
  const s2: SideOpts = { ...so, light, seed };
  const key = view.side
    ? `S|${who.okey}|${fkey(s2)}`
    : `F|${who.okey}|${fkey(f2)}`;
  return {
    key,
    x,
    y,
    z,
    scale,
    mirror,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

const CONTACT: Record<"day" | "golden", [number, number, number]> = {
  day: [0.2, 0.21, 0.33],
  golden: [0.24, 0.2, 0.33],
};
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];

const toSrgb = (v: number) => {
  const c = clamp01(v);
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
};

const hexOf = (c: [number, number, number], k: number) =>
  "#" +
  c
    .map((v) =>
      Math.round(255 * toSrgb(1 - (1 - v) * k))
        .toString(16)
        .padStart(2, "0")
    )
    .join("");

const blob = (
  cam: CamInfo,
  lightMode: "day" | "golden",
  out: Stage,
  x: number,
  y: number,
  z: number,
  sc = 1,
  k = 1
) => {
  const hl = Math.hypot(cam.sunDir.x, cam.sunDir.z) || 1;
  const ox = -cam.sunDir.x / hl;
  const oz = -cam.sunDir.z / hl;
  const rot = Math.atan2(-ox, -oz);
  if (lightMode === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, cam.sunDir.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc;
    const h = len + 0.55 * sc;
    const c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({
      key: `blob|shadow|${tc}`,
      cw: 128,
      ch: 256,
      draw: (p) => fxShadow(p, tc),
      x: x + ox * c,
      y: y + 0.018,
      z: z + oz * c,
      w: 0.72 * sc,
      h,
      flat: true,
      rot,
    });
  }
  const cc = hexOf(CONTACT[lightMode], k);
  out.fx.push({
    key: `blob|contact|${cc}`,
    cw: 128,
    ch: 128,
    draw: (p) => fxContact(p, cc),
    x: x + ox * 0.03 * sc,
    y: y + 0.022,
    z: z + oz * 0.03 * sc,
    w: 0.52 * sc,
    h: 0.4 * sc,
    flat: true,
    rot,
  });
};

const exprMarch = (
  id: number,
  t: number,
  i: number,
  tau: number
): { expr: Expr; look: number } => {
  const lau = i % 3 === 0;
  const whi = i % 5 === 1;
  const L = LEAD;
  switch (id) {
    case 1:
      return { expr: lau ? "laugh" : whi ? "whistle" : "grin", look: 0 };
    case 2:
    case 3:
      return {
        expr: i % 4 === 3 ? "smile_closed" : i % 2 ? "neutral" : "stern",
        look: 0,
      };
    case 4:
      return t < 16.17 - L
        ? { expr: i % 2 ? "neutral" : "stern", look: 0 }
        : t < 17.3 - L
          ? { expr: lau ? "shock" : "nervous", look: 0 }
          : { expr: "neutral", look: 0 };
    case 5:
      return {
        expr:
          t < 19.48 - L
            ? "neutral"
            : t < 20.6 - L
              ? "grin"
              : i % 2
                ? "laugh"
                : "grin",
        look: 0,
      };
    case 6:
      return {
        expr:
          (i === 2 && t > 21.9 - L) || (t > 23.7 - L && i % 4 === 1)
            ? "whistle"
            : t > 23.7 - L && lau
              ? "laugh"
              : "grin",
        look: 0,
      };
    case 7:
      return t < 29.4 - L
        ? { expr: lau ? "laugh" : "grin", look: 0 }
        : t < 30.6 - L
          ? { expr: i % 2 ? "nervous" : "grin", look: -1 }
          : { expr: "nervous", look: 0 };
    case 8:
      return {
        expr: tau < SNAP - L ? "nervous" : "shock",
        look: tau < SNAP + 0.6 ? -1 : 0,
      };
    default:
      return { expr: whi ? "whistle" : "grin", look: 0 };
  }
};

const column = (
  id: number,
  t: number,
  b: BridgeState,
  cam: CamInfo,
  lightMode: "day" | "golden",
  out: Stage
) => {
  const s = BRIDGE_SHOTS[id - 1];
  const tau = s.tau(t);
  const stopT = SNAP + 0.3;
  const walkT = id === 8 ? Math.min(tau, stopT) : tau;
  const F = front(walkT);
  const ph = marchPhase(walkT);
  const st = stomp(tau);
  const falling = id === 8 && tau >= DROP0;

  for (let i = 0; i < COUNT; i++) {
    const row = i >> 2;
    const x0 = FILES[i & 3] + (hh(i) - 0.5) * 0.08;
    const z = F + row * ROW_GAP + (hh(i, 2) - 0.5) * 0.1;
    let x = x0;
    let y = Math.abs(z) <= 30 ? deckY(z, b) : D0;
    const who: Who = { i, o: SOLDIER[vOf(i)], okey: `s${vOf(i)}` };
    const marchExpr = exprMarch(id, t, i, tau);
    let expr = marchExpr.expr;
    const look = marchExpr.look;
    let mode: "march" | "stand" | "fall" | "sit" =
      id === 8 && tau >= SNAP + 0.25 ? "stand" : "march";
    let tilt = 0;

    if (falling) {
      const lagY =
        D0 +
        b.bounce * shapeZ(z) -
        dropU(tau - 0.13) * DROP_H * dropW(z);
      const air = Math.max(0, lagY - y);
      y += air;
      const u = clamp01((tau - DROP0) / (DROP1 - DROP0));
      x = x0 + (hh(i, 3) - 0.5) * 0.7 * u;
      mode = tau < DROP1 + 0.13 ? "fall" : "sit";
      tilt = mode === "fall" ? (hh(i, 4) - 0.5) * 50 * u : 0;
      if (mode === "sit") expr = i % 3 ? "dazed" : "shock";
    }

    const view = viewOfPerson(cam.pos, cam.right, x, z, 0, -1);
    const blink =
      expr !== "whistle" ? lidAt(t, BRIDGE_FPS, i, SWAPS[id]) : 0;
    const fo: FrontOpts = {
      phase: mode === "march" ? ph : 0,
      expr,
      mode,
      look,
      blink,
      lift: 60 * st,
      tilt,
    };
    const so: SideOpts = {
      phase: mode === "march" ? ph : 0,
      expr,
      mode: mode === "march" ? "march" : "stand",
      blink,
      stomp: st,
      stride: view.fs,
    };

    out.places.push(
      person(
        cam,
        who,
        x,
        y,
        z,
        mode === "fall" || mode === "sit"
          ? { side: false, mirror: false }
          : view,
        fo,
        so
      )
    );
    if (mode === "march" || mode === "stand") blob(cam, lightMode, out, x, y, z);

    if (
      expr === "whistle" &&
      (id === 6 || id === 1 || id === 13) &&
      cam.pos.distanceTo(tmp.set(x, y, z)) < 16
    ) {
      for (let n = 0; n < 4; n++) {
        const age = ((t - 21.9 + n * 0.42 + hh(i, 5)) % 1.68) / 1.68;
        const pop =
          Math.min(1, age * 7) * (age > 0.82 ? (1 - age) / 0.18 : 1);
        if (pop <= 0.02) continue;
        const kind = (n + i) % 2;
        const side = 0.16 + 0.32 * age + 0.05 * Math.sin(age * 9 + n);
        out.fx.push({
          key: `note${kind}`,
          cw: 220,
          ch: 260,
          draw: (p) => fxNote(p, kind),
          x: x + cam.right.x * side,
          y: y + 1.5 + 0.85 * age,
          z: z + cam.right.z * side - 0.1,
          w: 0.17 * pop,
          h: 0.2 * pop,
          rot: 0.3 * Math.sin(age * 6 + n),
        });
      }
    }
  }
};

const shakoAlone = (p: Pen) => {
  p.poly(
    [
      [42, 160],
      [158, 160],
      [166, 50],
      [34, 50],
    ],
    "#3a3d47",
    8
  );
  p.ell(100, 158, 60, 10, "#16171b", 7, 0, 180);
  p.ell(100, 96, 14, 12, "#c9ccd2", 6);
  p.ell(100, 36, 14, 14, "#2b7a4b", 6);
};

const puddle = (p: Pen) => {
  p.ell(150, 75, 140, 58, "#6f97c6", 0);
  p.ell(120, 62, 60, 16, "#a9c9ea", 0);
};

const WATERLINE = hexOf([0.3, 0.36, 0.52], 1);

const sitters = (
  cam: CamInfo,
  lightMode: "day" | "golden",
  t: number,
  out: Stage,
  spots: [number, number, number][],
  exprs: (i: number) => Expr,
  stars: (i: number) => boolean,
  water: boolean
) => {
  spots.forEach(([x, y, z], i) => {
    const bare = i % 3 === 1;
    const v = vOf(i + 3);
    const who: Who = {
      i,
      o: bare ? BARE[v] : SOLDIER[v],
      okey: `${bare ? "b" : "s"}${v}`,
    };
    const expr = exprs(i);
    const bob = water ? 0.03 * Math.sin(t * 2.2 + i) : 0;
    out.places.push(
      person(
        cam,
        who,
        x,
        y + bob,
        z,
        { side: false, mirror: false },
        { mode: "sit", expr, blink: lidAt(t, BRIDGE_FPS, i), look: 0 },
        {}
      )
    );
    if (stars(i)) {
      const u = (t * 0.9 + hh(i)) % 1;
      out.fx.push({
        key: `stars${q(u, 30)}`,
        cw: 420,
        ch: 210,
        draw: (p) => fxStars(p, q(u, 30)),
        x,
        y: y + bob + 1.3,
        z,
        w: 0.75,
        h: 0.375,
      });
    }
    if (water) {
      const u = ((t + hh(i, 7) * 2) % 2.2) / 2.2;
      out.fx.push({
        key: `ring${q(u, 30)}`,
        cw: 600,
        ch: 600,
        draw: (p) => fxRing(p, q(u, 30)),
        x,
        y: 0.03,
        z,
        w: 2.0,
        h: 2.0,
        flat: true,
      });
      out.fx.push({
        key: `blob|contact|${WATERLINE}`,
        cw: 128,
        ch: 128,
        draw: (p) => fxContact(p, WATERLINE),
        x,
        y: 0.034 + bob * 0.3,
        z,
        w: 0.7,
        h: 0.5,
        flat: true,
      });
      if (bare) {
        out.fx.push({
          key: "shako",
          cw: 200,
          ch: 200,
          draw: shakoAlone,
          x: x + 0.55 + 0.3 * hh(i, 8),
          y: 0.12 + 0.03 * Math.sin(t * 2 + i),
          z: z - 0.3,
          w: 0.42,
          h: 0.42,
          rot: -0.5 + hh(i, 6),
        });
      }
    } else {
      out.fx.push({
        key: "puddle",
        cw: 300,
        ch: 150,
        draw: puddle,
        x,
        y: D0 + 0.02,
        z: z - 0.05,
        w: 1.5,
        h: 0.75,
        flat: true,
      });
      blob(cam, lightMode, out, x, y, z, 1.05, 0.8);
    }
  });
};

const FLOAT: { kind: "shako" | "plank" | "drum"; x: number; z: number; s: number; r: number }[] = [
  { kind: "shako", x: -0.25, z: -22.5, s: 0.46, r: 0.6 },
  { kind: "shako", x: 0.95, z: -24.6, s: 0.42, r: 0.25 },
];

const flotsam = (t: number, out: Stage) =>
  FLOAT.forEach((f, i) => {
    const bob = 0.03 * Math.sin(t * 1.9 + i * 1.7);
    const r = f.r + 0.08 * Math.sin(t * 1.3 + i);
    const [cw, ch, draw, ar] =
      f.kind === "shako"
        ? ([200, 200, shakoAlone, 1] as const)
        : f.kind === "plank"
          ? ([320, 110, fxPlank, 110 / 320] as const)
          : ([260, 240, fxDrum, 240 / 260] as const);
    const w = f.s;
    const h = f.s * ar;
    out.fx.push({
      key: f.kind,
      cw,
      ch,
      draw,
      x: f.x,
      y: 0.28 * h + bob,
      z: f.z,
      w,
      h,
      rot: r,
    });
    out.fx.push({
      key: `ring${q((t * 0.45 + i * 0.3) % 1, 30)}`,
      cw: 600,
      ch: 600,
      draw: (p) => fxRing(p, q((t * 0.45 + i * 0.3) % 1, 30)),
      x: f.x,
      y: 0.03,
      z: f.z,
      w: 1.1 * f.s + 0.5,
      h: 1.1 * f.s + 0.5,
      flat: true,
    });
  });

const CHEER: [number, number][] = [
  [8.01 - LEAD, 9.45],
  [65.96 - LEAD, 67.5],
];

const townsfolkAt = (
  cam: CamInfo,
  lightMode: "day" | "golden",
  t: number,
  out: Stage
) => {
  const spots: [number, number][] = [];
  for (let i = 0; i < 26; i++) {
    const bank = i < 13 ? -1 : 1;
    const k = i % 13;
    const sx = k % 2 ? 1 : -1;
    spots.push([
      sx * (5.2 + (k >> 1) * 1.7 + hh(i) * 0.6),
      bank * (31.6 + hh(i, 2) * 3.2),
    ]);
  }
  const on = CHEER.some(([a, b]) => t >= a && t < b);
  spots.forEach(([x, z], i) => {
    const kid = i % 5 === 2;
    const o = kid ? KID : FOLK[i % 6];
    const hop = kid && on ? Math.max(0, Math.sin(t * 7 + i)) * 0.18 : 0;
    const who: Who = { i: i + 200, o, okey: kid ? "kid" : `f${i % 6}` };
    const expr: Expr = (["smile", "grin", "laugh", "smile_closed"] as Expr[])[
      i % 4
    ];
    const fo: FrontOpts = {
      mode: "stand",
      expr,
      wave: i % 3 === 2 || !on ? undefined : q(Math.sin(t * 9 + i * 1.3), 30),
      blink: lidAt(t, BRIDGE_FPS, i + 40),
    };
    out.places.push(
      person(
        cam,
        who,
        x,
        D0 + hop,
        z,
        { side: false, mirror: false },
        fo,
        {},
        kid ? 0.72 : 1
      )
    );
    blob(cam, lightMode, out, x, D0, z, kid ? 0.72 : 1, hop > 0 ? 0.6 : 1);
  });
};

const tourists = (
  cam: CamInfo,
  lightMode: "day" | "golden",
  t: number,
  out: Stage
) => {
  const t0 = 62.08;
  for (let i = 0; i < 24; i++) {
    const sp = 0.55 + hh(i) * 0.5;
    const z = -4 + (i / 24) * 28 + hh(i, 2) * 1.5 - sp * (t - t0);
    const x = (hh(i, 3) - 0.5) * 4.0;
    const bare = i % 5 === 2;
    const v = vOf(i);
    const who: Who = {
      i,
      o: bare ? BARE[v] : SOLDIER[v],
      okey: `${bare ? "b" : "s"}${v}`,
    };
    const prop = i % 7 === 3 ? "icecream" : bare ? "shako" : null;
    const lick = prop === "icecream" && (t * 0.7 + hh(i, 4)) % 1 < 0.45;
    const expr: Expr = lick
      ? "lick"
      : (["smile", "smile_closed", "grin", "smile"] as Expr[])[i % 4];
    const phase = q(((t - t0) * sp / 1.4 + hh(i, 5)) % 1, 120);
    const look = Math.round(Math.sin(t * 0.8 + i * 1.7) * 1.2);
    const fo: FrontOpts = {
      mode: "stroll",
      phase,
      expr,
      look: Math.max(-1, Math.min(1, look)),
      prop,
      blink: lidAt(t, BRIDGE_FPS, i),
    };
    const view = viewOfPerson(cam.pos, cam.right, x, z, 0, -1);
    const so: SideOpts = {
      mode: "march",
      phase,
      expr,
      stomp: 0.55,
      stride: 0.875 * view.fs,
    };
    out.places.push(person(cam, who, x, D0, z, view, fo, so));
    blob(cam, lightMode, out, x, D0, z);
  }
};

export const HITS = [59.79, 60.33, 61.69];
export const SIGN_AT: V3 = [2.25, D0, -30.9];

const hammerK = (t: number) => {
  let k = 1;
  for (const th of HITS) {
    const n = (t - th) * BRIDGE_FPS;
    if (n >= -11 && n < -7) k = Math.min(k, 1 - smooth((n + 11) / 4));
    else if (n >= -7 && n < 0) k = 0;
  }
  return k;
};

const officer = (
  cam: CamInfo,
  lightMode: "day" | "golden",
  t: number,
  out: Stage
) => {
  const fo: FrontOpts = {
    mode: "stand",
    expr: "stern",
    prop: ["hammer", q(hammerK(t), 30)],
    blink: lidAt(t, BRIDGE_FPS, 99),
    facing: 1,
  };
  out.places.push(
    person(
      cam,
      { i: 99, o: OFFICER, okey: "off" },
      3.35,
      D0,
      -31.55,
      { side: false, mirror: false },
      fo,
      {}
    )
  );
  blob(cam, lightMode, out, 3.35, D0, -31.55, 1.1);
  for (const th of HITS) {
    if (t >= th && t < th + 5 / BRIDGE_FPS) {
      const u = (t - th) / (5 / BRIDGE_FPS);
      out.fx.push({
        key: `burst${q(u, 30)}`,
        cw: 500,
        ch: 500,
        draw: (p) => fxBurst(p, q(u, 30)),
        x: 2.95,
        y: D0 + 1.55,
        z: -31.0,
        w: 0.9,
        h: 0.9,
      });
    }
  }
};

export const SWING_T = 1.55;
export const PUSH0 = 48.79;
const pushes = [0, 1, 2, 3].map((k) => PUSH0 + k * SWING_T);
export const swingAmp = (t: number) =>
  6 + pushes.reduce((a, tp) => a + 11 * smooth((t - tp) / 0.3), 0);
export const swingAngle = (t: number) =>
  -((swingAmp(t) * Math.PI) / 180) *
  Math.cos((2 * Math.PI * (t - PUSH0)) / SWING_T);

const kidBack = (th: number): [number, number] => {
  const lx = -0.083;
  const ly = -2.174;
  return [
    PARK[0] - (lx * Math.cos(th) - ly * Math.sin(th)),
    PARK[1] + 2.88 + lx * Math.sin(th) + ly * Math.cos(th),
  ];
};

const pushSpot = (k: number) => {
  const A = (swingAmp(pushes[k]) * Math.PI) / 180;
  const [bx, by] = kidBack(-A);
  const cy = 975 - (by - D0) / SU;
  const dy = cy - 515;
  const dx = Math.sqrt(Math.max(120 * 120, 222 * 222 - dy * dy));
  return {
    px: bx + (53 + dx) * SU,
    hand: [300 + 53 + dx, cy] as [number, number],
  };
};

const park = (
  cam: CamInfo,
  lightMode: "day" | "golden",
  t: number,
  out: Stage
) => {
  const th = swingAngle(t);
  const vel = Math.sin((2 * Math.PI * (t - PUSH0)) / SWING_T);
  const A = (swingAmp(t) * Math.PI) / 180;
  const kick = q(0.35 + 0.55 * vel, 40);
  const expr: Expr = A < 0.35 ? "smile" : A < 0.6 ? "grin" : "laugh";
  const light = light2D(cam.sunDir, cam.right, true);
  const lid = lidAt(t, BRIDGE_FPS, 78);
  out.places.push({
    key: `swing|${kick}|${expr}|${q(light)}|${lid}`,
    geo: "swing",
    x: PARK[0],
    y: PARK[1] + 2.88,
    z: PARK[2],
    yaw: Math.PI,
    roll: th,
    draw: (p) => swingKid(p, KID, kick, expr, light, lid),
    size: [490, 1610, 0.7],
  });
  const push = Math.max(
    0,
    ...pushes.map((tp) => 1 - Math.abs(t - tp + 0.05) / 0.32)
  );
  let k = 0;
  while (k < pushes.length - 1 && t > pushes[k] + 0.35) k++;
  const cur = pushSpot(k);
  const prev = pushSpot(Math.max(0, k - 1));
  const step =
    k > 0 ? smooth((t - (pushes[k - 1] + 0.35)) / (SWING_T - 0.7)) : 1;
  const px = prev.px + (cur.px - prev.px) * step;
  const pz = PARK[2] + 0.1;
  const so: SideOpts = {
    mode: "push",
    pose: q(push, 40),
    expr: push > 0.3 ? "grin" : "smile",
    blink: lidAt(t, BRIDGE_FPS, 77),
    hand: cur.hand,
  };
  out.places.push({
    ...person(
      cam,
      { i: 77, o: PARENT, okey: "parent" },
      px,
      D0,
      pz,
      { side: true, mirror: true },
      {},
      so
    ),
    mirror: false,
    yaw: Math.PI,
  });
  blob(cam, lightMode, out, px, D0, pz);
};

export const stage = (
  id: number,
  t: number,
  b: BridgeState,
  cam: CamInfo
): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = BRIDGE_SHOTS[id - 1];
  const lightMode = s.light;
  if (s.crowd === "march" || s.crowd === "fall") {
    column(id, t, b, cam, lightMode, out);
  }
  if (s.towns) townsfolkAt(cam, lightMode, t, out);
  if (s.crowd === "water") {
    const spots: [number, number, number][] = [];
    for (let i = 0; i < 40; i++) {
      spots.push([
        FILES[i & 3] * 1.12 + (hh(i, 11) - 0.5) * 0.6,
        -0.6,
        -21.6 + (i >> 2) * 1.6 + (hh(i, 12) - 0.5) * 0.7,
      ]);
    }
    const happy: Expr[] = ["relief", "relief_open", "smile", "relief"];
    const hurt: Expr[] = ["pained", "dazed", "pained", "dazed"];
    sitters(
      cam,
      lightMode,
      t,
      out,
      spots,
      (i) => (id === 9 ? happy : hurt)[i % 4],
      (i) => id === 10 && i % 4 === 1,
      true
    );
    flotsam(t, out);
  }
  if (s.crowd === "bank") {
    const spots: [number, number, number][] = [
      [-7.2, D0, -33.6],
      [-6.1, D0, -32.1],
      [-5.0, D0, -34.3],
      [-4.3, D0, -31.6],
      [-3.4, D0, -33.2],
      [-2.4, D0, -31.9],
      [-6.8, D0, -35.4],
      [-4.1, D0, -35.6],
      [-1.9, D0, -34.6],
    ];
    const ex: Expr[] = ["dazed", "relief", "smile_closed", "pained"];
    sitters(
      cam,
      lightMode,
      t,
      out,
      spots,
      (i) => ex[i % 4],
      (i) => i % 4 === 0,
      false
    );
    officer(cam, lightMode, t, out);
  }
  if (s.crowd === "tourists") tourists(cam, lightMode, t, out);
  if (id === 12) park(cam, lightMode, t, out);
  return out;
};

export const snapFx = (tau: number, at: V3, out: Stage) => {
  if (tau >= SNAP && tau < SNAP + 0.45) {
    const u = (tau - SNAP) / 0.45;
    out.fx.push({
      key: `bigburst${q(u, 30)}`,
      cw: 500,
      ch: 500,
      draw: (p) => fxBurst(p, q(u, 30)),
      x: at[0],
      y: at[1] + 0.12,
      z: at[2] - 0.15,
      w: 1.5,
      h: 1.5,
    });
  }
};

export const splashFx = (tau: number, out: Stage) => {
  const u = (tau - DROP1) / 1.1;
  if (u < 0 || u >= 1) return;
  for (const [x, z, s] of [
    [-2.9, -24, 1],
    [2.9, -21, 0.9],
    [-2.9, -15, 0.85],
    [2.9, -9, 0.8],
    [0, -27.5, 1.2],
    [-2.9, -5, 0.6],
  ] as const) {
    out.fx.push({
      key: `splash${q(u, 30)}`,
      cw: 800,
      ch: 800,
      draw: (p) => fxSplash(p, q(u, 30)),
      x,
      y: 2.6 * s,
      z,
      w: 7 * s,
      h: 7 * s,
    });
  }
};

export const creakFx = (t: number, pts: V3[], out: Stage, size = 0.8) =>
  pts.forEach(([x, y, z], i) => {
    const u = q((t * 1.3 + i * 0.37) % 1, 30);
    out.fx.push({
      key: `creak${u}`,
      cw: 300,
      ch: 300,
      draw: (p) => fxCreak(p, u),
      x,
      y,
      z,
      w: size,
      h: size,
      rot: i * 0.6 - 0.6,
    });
  });
