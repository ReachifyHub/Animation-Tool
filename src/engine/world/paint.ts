import * as THREE from "three";
import { pick, randRange } from "../core/DeterministicRandom";
import { ResourceManager } from "../core/ResourceManager";

type R = () => number;
type G = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const U = (r: R, a: number, b: number) => randRange(r, a, b);
const _jc = new THREE.Color();
const _hsl = { h: 0, s: 0, l: 0 };

export const jit = (r: R, hex: string, dv = 0.1, dh = 5, ds = 0.15): string => {
  _jc.set(hex).getHSL(_hsl);
  const k = (a: number) => 1 + (r() * 2 - 1) * a;
  _jc.setHSL(
    (_hsl.h + ((r() * 2 - 1) * dh) / 360 + 1) % 1,
    Math.min(1, _hsl.s * k(ds)),
    Math.min(0.97, _hsl.l * k(dv))
  );
  return "#" + _jc.getHexString();
};

const dim = (hex: string, k: number): string => {
  _jc.set(hex).getHSL(_hsl);
  _jc.setHSL(_hsl.h, _hsl.s, Math.min(0.92, _hsl.l * k));
  return "#" + _jc.getHexString();
};

const wrapX = (W: number, x: number, w: number, fn: (x: number) => void) => {
  fn(x);
  if (x + w > W) fn(x - W);
  if (x < 0) fn(x + W);
};

const wrap2 = (
  W: number,
  H: number,
  x: number,
  y: number,
  rad: number,
  fn: (x: number, y: number) => void
) => {
  for (const ox of [0, -W, W]) {
    for (const oy of [0, -H, H]) {
      const X = x + ox;
      const Y = y + oy;
      if (X + rad > 0 && X - rad < W && Y + rad > 0 && Y - rad < H) fn(X, Y);
    }
  }
};

const rr = (g: G, x: number, y: number, w: number, h: number, k: number) => {
  const rk = Math.max(0, Math.min(k, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rk, y);
  g.arcTo(x + w, y, x + w, y + h, rk);
  g.arcTo(x + w, y + h, x, y + h, rk);
  g.arcTo(x, y + h, x, y, rk);
  g.arcTo(x, y, x + w, y, rk);
  g.closePath();
};

const blotch = (g: G, x: number, y: number, rad: number, sx: number, rgb: string, a: number) => {
  g.save();
  g.translate(x, y);
  g.scale(sx, 1);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(-rad, -rad, rad * 2, rad * 2);
  g.restore();
};

const grain = (
  g: G,
  r: R,
  W: number,
  x: number,
  y: number,
  len: number,
  amp: number,
  lw: number,
  col: string
) => {
  const n = Math.max(2, Math.round(len / 180));
  const dy = Array.from({ length: n + 1 }, () => (r() - 0.5) * 2 * amp);
  wrapX(W, x, len, (xx) => {
    g.strokeStyle = col;
    g.lineWidth = lw;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(xx, y + dy[0]);
    for (let i = 1; i <= n; i++) {
      const x1 = xx + (len * i) / n;
      g.quadraticCurveTo(
        x1 - len / n / 2,
        y + (dy[i - 1] + dy[i]) / 2 + (i % 2 ? 0.3 : -0.3) * amp,
        x1,
        y + dy[i]
      );
    }
    g.stroke();
  });
};

const nail = (g: G, x: number, y: number, rad: number, col = "#3a2212") => {
  g.fillStyle = col;
  g.beginPath();
  g.arc(x, y, rad, 0, TAU);
  g.fill();
  g.fillStyle = "rgba(255,240,215,0.55)";
  g.beginPath();
  g.arc(x - rad * 0.32, y - rad * 0.32, rad * 0.36, 0, TAU);
  g.fill();
};

const brickCol = (r: R) => {
  const c = jit(
    r,
    pick(r, ["#c0583a", "#b44f35", "#c8643f", "#a94a33", "#cf6e45", "#b9603f"]),
    0.24,
    6,
    0.15
  );
  const u = r();
  return u < 0.12 ? dim(c, 0.68) : u > 0.9 ? dim(c, 1.22) : c;
};

export const beamTex = (rm: ResourceManager) =>
  rm.ctex("beam", 256, 256, (g, r) => {
    g.fillStyle = "#a8743f";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(85,48,20,.16)";
    g.lineWidth = 2.5;
    for (let i = 0; i < 22; i++) {
      const y = r() * 256;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(90, y + 5, 170, y - 5, 256, y);
      g.stroke();
    }
  });

export const bedTex = (rm: ResourceManager) =>
  rm.ctex("bed", 512, 512, (g, r) => {
    g.fillStyle = "#a88f62";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = pick(r, ["#8f7a52", "#bca37a", "#9c8a66", "#7d6c4c"]);
      g.beginPath();
      g.ellipse(r() * 512, r() * 512, 4 + r() * 9, 3 + r() * 6, r() * 3, 0, 7);
      g.fill();
    }
  });

export const brickTex = (rm: ResourceManager) =>
  rm.ctex("brick", 512, 512, (g, r) => {
    g.fillStyle = "#e6d3b3";
    g.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 16; row++) {
      for (let i = 0; i < 8; i++) {
        const c = brickCol(r);
        const x = i * 64 + (row % 2) * 32 + 2;
        const y = row * 32 + 2;
        for (const ox of [0, -512]) {
          g.fillStyle = c;
          g.fillRect(x + ox, y, 60, 28);
          g.fillStyle = "rgba(255,235,210,0.16)";
          g.fillRect(x + ox + 2, y, 56, 3);
          g.fillStyle = "rgba(70,30,20,0.14)";
          g.fillRect(x + ox + 2, y + 25, 56, 3);
        }
      }
    }
    for (let i = 0; i < 9; i++) {
      const x = r() * 512;
      const y = r() * 512;
      const rad = 30 + r() * 70;
      for (const ox of [-512, 0, 512]) {
        for (const oy of [-512, 0, 512]) {
          g.save();
          g.translate(x + ox, y + oy);
          g.scale(1.3, 1);
          const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad);
          gr.addColorStop(0, "rgba(70,45,35,0.13)");
          gr.addColorStop(1, "rgba(70,45,35,0)");
          g.fillStyle = gr;
          g.fillRect(-rad, -rad, 2 * rad, 2 * rad);
          g.restore();
        }
      }
    }
  });

export const planksHD = (rm: ResourceManager, maxSize = 2048) =>
  rm.ctex("planksHD_" + maxSize, maxSize, maxSize, (g, r) => {
    const S = maxSize;
    const sc = S / 2048;
    const B = 256 * sc;
    const GAP = 12 * sc;
    const fills = ["#c99669", "#c18e64", "#d19f6e", "#bb8961", "#c69466", "#c79b6f"];
    for (let i = 0; i < 8; i++) {
      const y = i * B;
      g.save();
      g.beginPath();
      g.rect(0, y, S, B);
      g.clip();
      g.fillStyle = jit(r, pick(r, fills), 0.05, 3, 0.08);
      g.fillRect(0, y, S, B);
      for (let k = 0; k < 5; k++) {
        const x = U(r, 0, S);
        const rad = U(r, 120 * sc, 260 * sc);
        const light = r() > 0.5;
        wrapX(S, x - rad * 3, rad * 6, (xx) =>
          blotch(g, xx + rad * 3, y + B / 2, rad, 3, light ? "255,236,200" : "110,60,25", light ? 0.12 : 0.1)
        );
      }
      for (let k = 0; k < 18; k++) {
        const light = r() < 0.25;
        grain(
          g,
          r,
          S,
          U(r, 0, S),
          y + U(r, 16 * sc, B - 16 * sc),
          U(r, 500 * sc, 1600 * sc),
          U(r, 2 * sc, 8 * sc),
          U(r, 2 * sc, 4 * sc),
          light ? "rgba(255,232,195,0.2)" : "rgba(95,48,18,0.3)"
        );
      }
      for (let k = 0; k < 4; k++) {
        grain(
          g,
          r,
          S,
          U(r, 0, S),
          y + U(r, 30 * sc, B - 30 * sc),
          U(r, 900 * sc, 1900 * sc),
          U(r, 4 * sc, 10 * sc),
          3.5 * sc,
          "rgba(70,32,10,0.4)"
        );
      }
      if (r() < 0.35) {
        const kx = U(r, 120 * sc, S - 120 * sc);
        const ky = y + U(r, 70 * sc, B - 70 * sc);
        const rx = U(r, 14 * sc, 24 * sc);
        const ry = rx * U(r, 0.45, 0.6);
        g.strokeStyle = "rgba(140,82,36,0.20)";
        g.lineWidth = 2 * sc;
        g.beginPath();
        g.ellipse(kx, ky, rx * 2.3, ry * 1.9, 0, 0, TAU);
        g.stroke();
        g.fillStyle = "rgba(150,88,38,0.30)";
        g.beginPath();
        g.ellipse(kx, ky, rx, ry, 0, 0, TAU);
        g.fill();
        g.strokeStyle = "rgba(105,55,22,0.55)";
        g.lineWidth = 2.5 * sc;
        g.stroke();
      }
      g.fillStyle = "rgba(255,238,200,0.35)";
      g.fillRect(0, y + GAP / 2 + 1, S, 3 * sc);
      const jx = U(r, 90 * sc, S - 90 * sc);
      g.fillStyle = "#24110a";
      g.fillRect(jx - 3 * sc, y, 7 * sc, B);
      for (const nx of [jx - 24 * sc, jx + 24 * sc]) {
        for (const f of [0.28, 0.72]) nail(g, nx, y + B * f, 5 * sc, "#22140c");
      }
      for (const nx of [512 * sc, 1536 * sc]) {
        for (const f of [0.3, 0.7]) nail(g, nx + U(r, -3 * sc, 3 * sc), y + B * f, 5 * sc, "#22140c");
      }
      g.restore();
    }
    for (let i = 0; i <= 8; i++) {
      g.fillStyle = "rgba(40,18,8,0.6)";
      g.fillRect(0, i * B - GAP / 2 - 3 * sc, S, GAP + 6 * sc);
      g.fillStyle = "#1c0c05";
      g.fillRect(0, i * B - GAP / 2, S, GAP);
    }
  });

export const beamHD = (rm: ResourceManager) =>
  rm.ctex("beamHD", 1024, 512, (g, r) => {
    const W = 1024;
    const H = 512;
    const T = H / 7;
    for (let k = 0; k < 7; k++) {
      const y = k * T;
      g.save();
      g.beginPath();
      g.rect(0, y, W, T);
      g.clip();
      g.fillStyle = pick(r, ["#a8743f", "#9e6b39", "#b07a44"]);
      g.fillRect(0, y, W, T);
      for (let i = 0; i < 6; i++) {
        const light = r() < 0.3;
        grain(
          g,
          r,
          W,
          U(r, 0, W),
          y + U(r, 8, T - 8),
          U(r, 250, 700),
          U(r, 1.5, 4),
          U(r, 1.5, 3),
          light ? "rgba(255,232,190,0.12)" : "rgba(85,48,20,0.16)"
        );
      }
      g.fillStyle = "rgba(255,235,195,0.30)";
      g.fillRect(0, y + 3, W, 3);
      const sh = g.createLinearGradient(0, y + T - 12, 0, y + T);
      sh.addColorStop(0, "rgba(60,28,8,0)");
      sh.addColorStop(1, "rgba(60,28,8,0.26)");
      g.fillStyle = sh;
      g.fillRect(0, y + T - 12, W, 12);
      const jx = U(r, 120, W - 120);
      g.fillStyle = "#4a2510";
      g.fillRect(jx - 2, y, 4, T);
      for (const bx of [jx - 30, jx + 30]) nail(g, bx, y + T / 2, 7, "#2f2a2a");
      g.restore();
      g.fillStyle = "#4a2510";
      g.fillRect(0, y - 1.5, W, 3);
    }
  });

const STONE_PAL: Record<string, { cols: string[]; mortar: string }> = {
  stoneHD: { cols: ["#d6c4a8", "#cbb89c", "#decfb5", "#c2ae91", "#d0bea2"], mortar: "#a08e76" },
  towerHD: { cols: ["#d6c4a8", "#cbb89c", "#decfb5", "#c2ae91", "#d0bea2"], mortar: "#a08e76" },
  tstoneHD: { cols: ["#e2d5bc", "#d7c8ac", "#e9dec9", "#ccbca1"], mortar: "#a69881" },
  wallHD: { cols: ["#c3b198", "#b8a68b", "#cdbda3", "#af9c83", "#beac94"], mortar: "#887762" },
  copeHD: { cols: ["#e5d9c1", "#dbcdb5", "#ebe1ce", "#d3c4ac"], mortar: "#a99982" },
};
const STONE_BIG = new Set(["towerHD", "tstoneHD", "wallHD", "stoneHD"]);

export const stoneHD = (
  rm: ResourceManager,
  key = "stoneHD",
  cols = ["#ddd0bf", "#d3c5b3", "#e5d9c9", "#cabba8"],
  mortar = "#a39584",
  maxSize = 2048
) => {
  const pal = STONE_PAL[key];
  if (pal) {
    cols = pal.cols;
    mortar = pal.mortar;
  }
  const S = Math.min(maxSize, STONE_BIG.has(key) ? 2048 : 1024);
  const sc = S / 1024;
  return rm.ctex(
    `${key}_${S}`,
    S,
    S,
    (g, r) => {
      const RH = 128;
      const J = 7;
      g.fillStyle = mortar;
      g.fillRect(0, 0, S, S);
      for (let row = 0; row < S / RH; row++) {
        const y = row * RH;
        const ws: number[] = [];
        let sum = 0;
        while (sum < S) {
          const w = U(r, 200, 360);
          ws.push(w);
          sum += w;
        }
        const k = S / sum;
        let x = (row % 2) * 140 + U(r, 0, 60);
        for (const w0 of ws) {
          const w = w0 * k;
          const col = jit(r, pick(r, cols), 0.1, 5, 0.18);
          const dl = U(r, -1, 1);
          const sp = Array.from({ length: 16 }, () => [r(), r(), U(r, 1, 2.2), r() < 0.6 ? 1 : 0]);
          const crack = r() < 0.15 ? Array.from({ length: 4 }, () => [r(), r()]) : null;
          wrapX(S, x % S, w, (xx) => {
            const X = xx + J / 2;
            const Y = y + J / 2;
            const BW = w - J;
            const BH = RH - J;
            rr(g, X, Y, BW, BH, 5);
            g.fillStyle = col;
            g.fill();
            g.fillStyle = dl > 0 ? `rgba(255,252,245,${0.07 * dl})` : `rgba(70,55,45,${-0.06 * dl})`;
            g.fill();
            g.fillStyle = "rgba(255,252,245,0.22)";
            g.fillRect(X + 3, Y, BW - 6, 6);
            g.fillStyle = "rgba(70,55,45,0.14)";
            g.fillRect(X + 3, Y + BH - 5, BW - 6, 5);
            for (const [u, v, s, dark] of sp) {
              g.fillStyle = dark ? "rgba(95,82,72,0.38)" : "rgba(255,255,255,0.35)";
              g.beginPath();
              g.arc(X + 6 + u * (BW - 12), Y + 8 + v * (BH - 16), s, 0, TAU);
              g.fill();
            }
            if (crack) {
              g.strokeStyle = "rgba(110,90,70,0.45)";
              g.lineWidth = 1.2;
              g.beginPath();
              crack.forEach(([u, v], i) => {
                const px = X + 10 + u * (BW - 20);
                const py = Y + 10 + v * (BH - 20);
                if (i) g.lineTo(px, py);
                else g.moveTo(px, py);
              });
              g.stroke();
            }
          });
          x += w;
        }
      }
      const n = sc * sc;
      for (let i = 0; i < 14 * n; i++) {
        const x = U(r, 0, S);
        const y = U(r, 0, S);
        const rad = U(r, 50, 170);
        const dark = r() < 0.75;
        wrap2(S, S, x, y, rad * 1.4, (xx, yy) =>
          blotch(g, xx, yy, rad, 1.4, dark ? "105,82,55" : "255,246,225", dark ? U(r, 0.07, 0.13) : 0.09)
        );
      }
    },
    { repeatX: 1024 / S, repeatY: 1024 / S }
  );
};

export const cobbleHD = (rm: ResourceManager, maxSize = 2048) => {
  const S = Math.min(maxSize, 2048);
  const sc = S / 2048;
  return rm.ctex(
    "cobbleHD_" + S,
    S,
    S,
    (g, r) => {
      const N = Math.round(48 * sc);
      const CH = S / N;
      const J = 5 * sc;
      g.fillStyle = "#867967";
      g.fillRect(0, 0, S, S);
      const cols = ["#c4b6a0", "#b8aa93", "#cdc1ab", "#af9f88", "#c7baa3", "#bdb19b", "#b8ad9c"];
      for (let row = 0; row < N; row++) {
        const y = row * CH;
        const ws: number[] = [];
        let sum = 0;
        while (sum < S) {
          const w = U(r, 48 * sc, 72 * sc);
          ws.push(w);
          sum += w;
        }
        const k = S / sum;
        let x = U(r, 0, 60 * sc);
        for (const w0 of ws) {
          const w = w0 * k;
          const col = jit(r, pick(r, cols), 0.1, 6, 0.2);
          const dy = U(r, -1.5 * sc, 1.5 * sc);
          const rad = U(r, 7 * sc, 12 * sc);
          wrapX(S, x % S, w, (xx) => {
            const X = xx + J / 2;
            const Y = y + J / 2 + dy;
            const W = w - J;
            const H = CH - J;
            rr(g, X, Y, W, H, rad);
            g.fillStyle = col;
            g.fill();
          });
          x += w;
        }
      }
      for (let i = 0; i < 40; i++) {
        const x = U(r, 0, S);
        const y = U(r, 0, S);
        const rad = U(r, 60 * sc, 220 * sc);
        const d = r() < 0.7;
        wrap2(S, S, x, y, rad * 1.3, (xx, yy) =>
          blotch(g, xx, yy, rad, 1.3, d ? "90,70,48" : "255,244,220", d ? U(r, 0.06, 0.12) : 0.1)
        );
      }
    },
    { repeatX: 0.5, repeatY: 0.5 }
  );
};

export const roofHD = (rm: ResourceManager, col: string, slate = false) =>
  rm.ctex(`roofHD_${col}_${slate ? 1 : 0}`, 1024, 1024, (g, r) => {
    const S = 1024;
    const C = 64;
    const TW = slate ? 52 : 77;
    g.fillStyle = col;
    g.fillRect(0, 0, S, S);
    for (let row = 0; row < S / C; row++) {
      const y = row * C;
      const off = ((row % 2) * TW) / 2 + U(r, -6, 6);
      const n = Math.ceil(S / TW) + 1;
      for (let i = 0; i < n; i++) {
        const x = i * TW - off;
        const tone = U(r, -1, 1);
        const fill = tone > 0 ? `rgba(255,240,225,${0.1 * tone})` : `rgba(60,25,20,${-0.1 * tone})`;
        wrapX(S, x, TW, (xx) => {
          g.fillStyle = fill;
          g.fillRect(xx, y, TW, C);
          g.fillStyle = slate ? "rgba(20,25,35,0.25)" : "rgba(60,25,20,0.22)";
          g.fillRect(xx, y, 2, C);
        });
      }
      g.fillStyle = slate ? "rgba(220,230,245,0.18)" : "rgba(255,235,220,0.22)";
      g.fillRect(0, y + C - 9, S, 3);
      g.fillStyle = slate ? "rgba(15,20,30,0.32)" : "rgba(55,22,18,0.32)";
      g.fillRect(0, y + C - 5, S, 5);
    }
  });

export const grassHD = (rm: ResourceManager) =>
  rm.ctex("grassHD", 1024, 1024, (g, r) => {
    const S = 1024;
    g.fillStyle = "#73b23d";
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 16; i++) {
      const x = U(r, 0, S);
      const y = U(r, 0, S);
      const rad = U(r, 120, 320);
      const light = r() > 0.5;
      wrap2(S, S, x, y, rad * 1.4, (xx, yy) =>
        blotch(g, xx, yy, rad, 1.4, light ? "140,198,80" : "92,154,48", 0.35)
      );
    }
    g.lineWidth = 2;
    g.lineCap = "round";
    g.lineJoin = "round";
    for (let i = 0; i < 1200; i++) {
      const x = U(r, 0, S);
      const y = U(r, 0, S);
      const h = U(r, 7, 16);
      const lean = U(r, -3, 3);
      const light = r() < 0.4;
      wrap2(S, S, x, y, 20, (xx, yy) => {
        g.strokeStyle = light ? "rgba(165,218,98,0.35)" : "rgba(78,138,38,0.45)";
        g.beginPath();
        g.moveTo(xx - 3 + lean, yy - h);
        g.lineTo(xx, yy);
        g.lineTo(xx + 3 + lean, yy - h * 0.8);
        g.stroke();
      });
    }
    for (let i = 0; i < 12; i++) {
      const x = U(r, 0, S);
      const y = U(r, 0, S);
      const c = pick(r, ["#f7f3e8", "#f4d24a", "#f3a9bb", "#f7f3e8"]);
      wrap2(S, S, x, y, 8, (xx, yy) => {
        g.fillStyle = c;
        g.beginPath();
        g.arc(xx, yy, 3.5, 0, TAU);
        g.fill();
      });
    }
  });

export const facadeHD = (
  rm: ResourceManager,
  key: string,
  wm: number,
  hm: number,
  o: { wall: string; shutter: string; door?: boolean; timber?: boolean; brick?: boolean }
) => {
  const PX = Math.min(72, 2048 / Math.max(wm, hm));
  const W = Math.round(wm * PX);
  const H = Math.round(hm * PX);
  const m = (v: number) => v * PX;
  return rm.ctex("facHD_" + key, W, H, (g, r) => {
    if (o.brick) {
      g.fillStyle = "#e9d3b4";
      g.fillRect(0, 0, W, H);
      const bw = m(0.25);
      const bh = m(0.085);
      for (let y = 0, row = 0; y < H; y += bh, row++) {
        for (let x = (-(row % 2) * bw) / 2; x < W; x += bw) {
          g.fillStyle = brickCol(r);
          g.fillRect(x + 1, y + 1, bw - 2, bh - 2);
        }
      }
    } else {
      g.fillStyle = o.wall;
      g.fillRect(0, 0, W, H);
      const n = Math.round((wm * hm) / 3) + 6;
      for (let i = 0; i < n; i++) {
        const light = r() > 0.5;
        blotch(g, U(r, 0, W), U(r, 0, H), m(U(r, 0.4, 1.5)), 1.5, light ? "255,255,255" : "120,90,60", light ? 0.07 : 0.05);
      }
    }
    const floors = Math.max(1, Math.floor(hm / 2.8));
    const nWin = Math.max(1, Math.floor(wm / 2.2));
    g.fillStyle = "rgba(70,55,45,0.28)";
    g.fillRect(0, H - m(0.45), W, m(0.45));
    const timberBeam = (x: number, y: number, w: number, h: number) => {
      g.fillStyle = "#6e4a30";
      g.fillRect(x, y, w, h);
      g.strokeStyle = "rgba(40,25,15,0.5)";
      g.lineWidth = 2;
      g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    };
    if (o.timber) {
      const t = m(0.18);
      timberBeam(0, 0, t, H);
      timberBeam(W - t, 0, t, H);
      timberBeam(0, 0, W, t);
      for (let fl = 1; fl < floors; fl++) timberBeam(0, H - m(fl * 2.8) - t / 2, W, t);
      for (let i = 1; i < nWin; i++) timberBeam((i * W) / nWin - t / 2, 0, t, H - m(2.8));
    }
    for (let fl = 0; fl < floors; fl++) {
      for (let i = 0; i < nWin; i++) {
        const cx = ((i + 0.5) * W) / nWin;
        const by = H - m(fl * 2.8 + 0.9);
        if (o.door && fl === 0 && i === Math.floor(nWin / 2)) {
          const dw = m(1.1);
          const dh = m(2.1);
          g.fillStyle = "#7a4a2c";
          g.beginPath();
          g.moveTo(cx - dw / 2, H);
          g.lineTo(cx - dw / 2, H - dh + dw / 2);
          g.arc(cx, H - dh + dw / 2, dw / 2, Math.PI, 0);
          g.lineTo(cx + dw / 2, H);
          g.closePath();
          g.fill();
          nail(g, cx + dw / 3, H - dh / 2, m(0.035), "#d9b04a");
          continue;
        }
        const ww = m(0.85);
        const wh = m(1.25);
        const x0 = cx - ww / 2;
        const y0 = by - wh;
        const tr = m(0.08);
        const sw = m(0.45);
        for (const sx of [x0 - tr - sw - m(0.02), x0 + ww + tr + m(0.02)]) {
          g.fillStyle = o.shutter;
          g.fillRect(sx, y0, sw, wh);
          g.strokeStyle = "rgba(40,30,40,0.55)";
          g.lineWidth = 1.5;
          g.strokeRect(sx, y0, sw, wh);
        }
        g.fillStyle = "#f7f2e8";
        g.fillRect(x0 - tr, y0 - tr, ww + 2 * tr, wh + 2 * tr);
        const gl = g.createLinearGradient(0, y0, 0, y0 + wh);
        gl.addColorStop(0, "#8d9cdb");
        gl.addColorStop(1, "#5761a8");
        g.fillStyle = gl;
        g.fillRect(x0, y0, ww, wh);
        g.fillStyle = "#f7f2e8";
        g.fillRect(cx - m(0.02), y0, m(0.04), wh);
        g.fillRect(x0, y0 + wh * 0.45 - m(0.02), ww, m(0.04));
      }
    }
  });
};

export const waterMarks = (rm: ResourceManager, key: string, nCrest: number, nGlint: number) =>
  rm.ctex(
    "waterMarks_" + key,
    1024,
    1024,
    (g, r) => {
      const S = 1024;
      g.fillStyle = "#000";
      g.fillRect(0, 0, S, S);
      g.globalCompositeOperation = "lighter";
      g.lineCap = "round";
      for (let i = 0; i < nCrest; i++) {
        const x = U(r, 0, S);
        const y = U(r, 0, S);
        const w = U(r, 18, 44);
        const sag = w * U(r, 0.3, 0.45);
        const lw = U(r, 3, 5);
        const a = U(r, 0, Math.PI);
        wrap2(S, S, x, y, w, (xx, yy) => {
          g.save();
          g.translate(xx, yy);
          g.rotate(a);
          const arc = (dy: number, col: string, k: number) => {
            g.strokeStyle = col;
            g.lineWidth = lw * k;
            g.beginPath();
            g.moveTo(-w / 2, dy);
            g.quadraticCurveTo(0, dy - sag * 2, w / 2, dy);
            g.stroke();
          };
          arc(0, "rgb(255,0,0)", 1);
          arc(lw * 1.5, "rgb(0,255,0)", 0.9);
          g.restore();
        });
      }
      for (let i = 0; i < nGlint; i++) {
        const x = U(r, 0, S);
        const y = U(r, 0, S);
        const len = U(r, 40, 140);
        const lw = U(r, 1.2, 2.4);
        const a = U(r, 0, Math.PI);
        wrap2(S, S, x, y, len, (xx, yy) => {
          g.save();
          g.translate(xx, yy);
          g.rotate(a);
          g.strokeStyle = "rgb(0,0,255)";
          g.lineWidth = lw;
          g.beginPath();
          g.moveTo(-len / 2, 0);
          g.lineTo(len / 2, 0);
          g.stroke();
          g.restore();
        });
      }
      g.globalCompositeOperation = "source-over";
    },
    { colorSpace: THREE.NoColorSpace, anisotropy: 16 }
  );

export const waterNear = (rm: ResourceManager) => waterMarks(rm, "near", 28, 5);
export const waterFar = (rm: ResourceManager) => waterMarks(rm, "far", 220, 30);

export const cloudHD = (
  rm: ResourceManager,
  seed: number,
  pal = { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" }
) =>
  rm.ctex(`cloudHD_${pal.lit}_${seed}`, 1024, 512, (g, r) => {
    const W = 1024;
    const H = 512;
    const base = 400;
    const n = 6 + Math.floor(r() * 4);
    const lobes: { x: number; y: number; r: number }[] = [];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const rad = (60 + 110 * Math.sin(Math.PI * t) ** 0.8) * U(r, 0.75, 1.15);
      lobes.push({ x: 150 + t * 724 + U(r, -30, 30), y: base - rad * U(r, 0.35, 0.65), r: rad });
    }
    for (let i = 0; i < Math.floor(n / 2); i++) {
      const t = U(r, 0.25, 0.75);
      const rad = U(r, 60, 110);
      lobes.push({ x: 150 + t * 724, y: base - 150 - rad * U(r, 0.3, 0.7), r: rad });
    }
    const layer = (dx: number, dy: number, k: number, col: string, blur: number) => {
      g.save();
      g.filter = `blur(${blur}px)`;
      g.fillStyle = col;
      g.beginPath();
      for (const l of lobes) {
        const x = l.x + dx * l.r;
        const y = l.y + dy * l.r;
        g.moveTo(x + l.r * k, y);
        g.arc(x, y, l.r * k, 0, TAU);
      }
      g.fill();
      g.restore();
    };
    layer(0, 0, 1.0, pal.shade, 6);
    layer(-0.04, -0.12, 0.9, pal.mid, 8);
    layer(-0.1, -0.26, 0.72, pal.lit, 10);
    g.globalCompositeOperation = "destination-in";
    const m = g.createLinearGradient(0, base - 18, 0, base + 6);
    m.addColorStop(0, "rgba(0,0,0,1)");
    m.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = m;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
  });

export const asphaltRoadHD = (rm: ResourceManager, lanes = 2) =>
  rm.ctex(`asphalt_${lanes}`, 1024, 1024, (g, r) => {
    const S = 1024;
    g.fillStyle = "#3b4048";
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.08)";
      g.fillRect(r() * S, r() * S, 3, 3);
    }
    g.fillStyle = "#e6b84c";
    g.fillRect(42, 0, 12, S);
    g.fillRect(S - 54, 0, 12, S);
    if (lanes >= 2) {
      g.fillStyle = "#f1f3f5";
      for (let y = 24; y < S; y += 128) g.fillRect(S / 2 - 8, y, 16, 72);
    }
  });

export const concreteHD = (rm: ResourceManager, tint = "#c8c5bc") =>
  rm.ctex(`concrete_${tint}`, 1024, 1024, (g, r) => {
    const S = 1024;
    g.fillStyle = tint;
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 36; i++) {
      const x = U(r, 0, S);
      const y = U(r, 0, S);
      const rad = U(r, 60, 180);
      wrap2(S, S, x, y, rad, (xx, yy) =>
        blotch(g, xx, yy, rad, 1.3, r() > 0.5 ? "255,255,255" : "90,85,80", 0.08)
      );
    }
    g.strokeStyle = "rgba(60,55,50,0.22)";
    g.lineWidth = 4;
    for (let y = 0; y <= S; y += 256) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(S, y);
      g.stroke();
    }
    for (let x = 0; x <= S; x += 256) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, S);
      g.stroke();
    }
  });

export const brushedMetalHD = (rm: ResourceManager, base = "#8b95a3") =>
  rm.ctex(`metal_${base}`, 512, 512, (g, r) => {
    const S = 512;
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 420; i++) {
      const y = r() * S;
      g.strokeStyle = r() > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(25,32,42,0.09)";
      g.lineWidth = 1 + r() * 2;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(S, y);
      g.stroke();
    }
  });

export const safetyStripeHD = (rm: ResourceManager) =>
  rm.ctex("safetyStripe", 256, 256, (g) => {
    const S = 256;
    g.fillStyle = "#f2b705";
    g.fillRect(0, 0, S, S);
    g.fillStyle = "#22252a";
    for (let i = -S; i < S * 2; i += 64) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 32, 0);
      g.lineTo(i - S + 32, S);
      g.lineTo(i - S, S);
      g.closePath();
      g.fill();
    }
  });

export const blueprintGridHD = (rm: ResourceManager) =>
  rm.ctex("blueprintGrid", 512, 512, (g) => {
    const S = 512;
    g.fillStyle = "#16355e";
    g.fillRect(0, 0, S, S);
    g.strokeStyle = "rgba(130,185,255,0.16)";
    g.lineWidth = 1;
    for (let i = 0; i <= S; i += 32) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, S);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(S, i);
      g.stroke();
    }
    g.strokeStyle = "rgba(170,215,255,0.34)";
    g.lineWidth = 2;
    for (let i = 0; i <= S; i += 128) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, S);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(S, i);
      g.stroke();
    }
  });
