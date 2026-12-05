import * as THREE from "three";
import { createRng, pick } from "@engine/core/DeterministicRandom";
import { ResourceManager } from "@engine/core/ResourceManager";
import {
  Batch,
  MatLibrary,
  V,
  VegFactory,
  boxGeo,
  inTheWay,
  quad,
  tri,
  type Ray,
} from "@engine/world/build";
import { brickTex, facadeHD, roofHD, stoneHD } from "@engine/world/paint";
import {
  buildFlowerCluster,
  buildHandCart,
  buildLanternPost,
  buildLilyPad,
  buildMarketStall,
  buildParkBench,
  buildWindmillTower,
  buildWoodenCanoe,
} from "@assets/index";
import { D0 } from "./story";

interface HouseStyle {
  wall: string;
  shutter: string;
  roof: string;
  timber?: boolean;
  brick?: boolean;
}

const STYLES: HouseStyle[] = [
  { wall: "#ecdab2", shutter: "#3f6fb5", roof: "#d27a62" },
  { wall: "#d8a95f", shutter: "#2f6a43", roof: "#b8644f" },
  { wall: "#c47a5c", shutter: "#2f5f6a", roof: "#8f97a8" },
  { wall: "#efdcb8", shutter: "#2f5f6a", roof: "#c9775a", timber: true },
  { wall: "#ddbd78", shutter: "#5a3b2a", roof: "#d27a62" },
  { wall: "#cc9a6c", shutter: "#3f6fb5", roof: "#8e7aa0" },
  { wall: "#e2c49a", shutter: "#8c3b4a", roof: "#c9775a" },
  { wall: "#e3d2b8", shutter: "#2f6a43", roof: "#8f97a8", brick: true },
];

const FOLD = 0.27;
const CLOTH_W = 1.1;
const CLOTH_H = 2.6;

export const flagTex = (rm: ResourceManager) =>
  rm.ctex("flagStGeorge", 256, 160, (g) => {
    g.fillStyle = "#f4f0e6";
    g.fillRect(0, 0, 256, 160);
    g.fillStyle = "#c8323a";
    g.fillRect(0, 62, 256, 36);
    g.fillRect(110, 0, 36, 160);
    g.fillStyle = "rgba(120,100,90,0.10)";
    g.fillRect(0, 150, 256, 10);
  });

const inPark = (x: number, z: number) => z < 0 && x > 46 && x < 96 && z > -100 && z < -49;
const inMill = (x: number, z: number) => z < 0 && x > -66 && x < -14 && z > -90 && z < -54;
const inChurch = (x: number, z: number) =>
  (z > 0 && x > 10 && x < 38 && z > 46 && z < 84) ||
  (z > 0 && x > 86 && x < 110 && z > 60 && z < 84);

export function buildBridgeTown(
  rm: ResourceManager,
  mats: MatLibrary,
  root: THREE.Object3D,
  rays: readonly Ray[] = [],
  vegDetail: 0 | 1 | 2 = 0
): void {
  const b = new Batch(rm);
  const veg = new VegFactory(rm, mats);
  const r = createRng(11);
  const ubGeo = b.markShared(new THREE.BoxGeometry(1, 1, 1));
  const roofMat = (col: string) =>
    mats.lam("roof" + col, () => ({
      map: roofHD(rm, col, col === "#8f97a8"),
      side: THREE.DoubleSide,
    }));

  const trimM = mats.lam("trimStone", () => ({ color: "#efe3c8" }));
  const capM = mats.lam("chimCap", () => ({ color: "#9a8778" }));
  const plinthM = mats.lam("plinthHD", () => ({ map: stoneHD(rm, "copeHD") }));

  const ub = (
    mat: THREE.Material,
    m: THREE.Matrix4,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number
  ) => {
    b.add(
      ubGeo,
      mat,
      m.clone().multiply(
        new THREE.Matrix4().compose(
          V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
          new THREE.Quaternion(),
          V(x1 - x0, y1 - y0, z1 - z0)
        )
      ),
      false
    );
  };

  const addHouse = (
    x: number,
    z: number,
    yaw: number,
    w: number,
    d: number,
    h: number,
    si: number,
    y = D0
  ) => {
    const across = Math.abs(Math.sin(yaw)) > 0.5;
    const hx = (across ? d : w) / 2 + 0.6;
    const hz = (across ? w : d) / 2 + 0.6;
    if (inTheWay(rays, x - hx, x + hx, y, y + h + d * 0.42 + 1.2, z - hz, z + hz)) return;

    const st = STYLES[si % STYLES.length];
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
    const frontM = mats.lam(`hf${si}_${w}_${h}`, () => ({
      map: facadeHD(rm, `hf${si}_${w}_${h}`, w, h, { ...st, door: true }),
    }));
    const sideM = mats.lam(`hs${si}_${h}`, () => ({
      map: facadeHD(rm, `hs${si}_${h}`, 8, h, st),
    }));
    const wallM = mats.lam("wall" + st.wall, () => ({
      color: st.brick ? "#c8643f" : st.wall,
    }));

    const hw = w / 2;
    const hd = d / 2;
    const rh = d * 0.42;
    const o = 0.35;

    b.add(quad(V(-hw, 0, hd), V(hw, 0, hd), V(hw, h, hd), V(-hw, h, hd)), frontM, m);
    b.add(quad(V(hw, 0, -hd), V(-hw, 0, -hd), V(-hw, h, -hd), V(hw, h, -hd)), sideM, m);
    b.add(quad(V(-hw, 0, -hd), V(-hw, 0, hd), V(-hw, h, hd), V(-hw, h, -hd)), sideM, m);
    b.add(quad(V(hw, 0, hd), V(hw, 0, -hd), V(hw, h, -hd), V(hw, h, hd)), sideM, m);
    b.add(tri(V(-hw, h, -hd), V(-hw, h, hd), V(-hw, h + rh, 0)), wallM, m);
    b.add(tri(V(hw, h, hd), V(hw, h, -hd), V(hw, h + rh, 0)), wallM, m);

    const ru = (w + 2 * o) / 4;
    const rv = Math.hypot(hd + o, rh) / 4;
    const rMat = roofMat(st.roof);
    b.add(
      quad(V(-hw - o, h - 0.25, hd + o), V(hw + o, h - 0.25, hd + o), V(hw + o, h + rh, 0), V(-hw - o, h + rh, 0), ru, rv),
      rMat,
      m
    );
    b.add(
      quad(V(hw + o, h - 0.25, -hd - o), V(-hw - o, h - 0.25, -hd - o), V(-hw - o, h + rh, 0), V(hw + o, h + rh, 0), ru, rv),
      rMat,
      m
    );

    const cx = hw * 0.45 * (si % 2 ? 1 : -1);
    b.add(
      boxGeo(V(cx - 0.4, h + rh * 0.3, -hd * 0.35 - 0.4), V(cx + 0.4, h + rh + 1.1, -hd * 0.35 + 0.4), 2),
      mats.lam("chim", () => ({ map: rm.rep(brickTex(rm), 1, 1) })),
      m
    );

    // 3D plinth + cornice + chimney cap
    b.add(boxGeo(V(-hw - 0.07, -0.05, -hd - 0.07), V(hw + 0.07, 0.45, hd + 0.07), 2), plinthM, m);
    ub(trimM, m, -hw - 0.12, hw + 0.12, h - 0.52, h - 0.25, hd, hd + 0.17);
    ub(trimM, m, -hw - 0.12, hw + 0.12, h - 0.52, h - 0.25, -hd - 0.17, -hd);
    const cz = -hd * 0.35;
    const top = h + rh + 1.1;
    ub(capM, m, cx - 0.52, cx + 0.52, top, top + 0.16, cz - 0.52, cz + 0.52);
  };

  for (const bank of [-1, 1]) {
    const away = bank > 0 ? Math.PI : 0;
    for (const sx of [-1, 1]) {
      let x = 8.5;
      while (x < 134) {
        const w = pick(r, [7, 9]);
        const h = pick(r, [7, 8.4, 9.8]);
        addHouse(sx * (x + w / 2), bank * 40.5, away, w, 8, h, Math.floor(r() * 8));
        x += w + (r() < 0.25 ? 2.5 : 0.25);
      }
    }
    for (const sx of [-1, 1]) {
      let z = 46;
      while (z < 150) {
        const w = pick(r, [7, 9]);
        const h = pick(r, [7, 8.4, 9.8]);
        if (!inChurch(sx * 10, bank * (z + w / 2))) {
          addHouse(sx * 10, bank * (z + w / 2), sx < 0 ? Math.PI / 2 : -Math.PI / 2, w, 8, h, Math.floor(r() * 8));
        }
        z += w + (r() < 0.2 ? 3 : 0.3);
      }
    }
    for (const zf of [52, 66, 80, 96]) {
      for (const sx of [-1, 1]) {
        let x = 17 + r() * 4;
        while (x < 124) {
          const w = pick(r, [7, 9]);
          const h = pick(r, [7, 8.4, 9.8]);
          const cx = sx * (x + w / 2);
          const cz = bank * (zf + 4 + r() * 2);
          if (r() > 0.22 && !inPark(cx, cz) && !inMill(cx, cz) && !inChurch(cx, cz)) {
            addHouse(cx, cz, away, w, 8, h, Math.floor(r() * 8));
          }
          x += w + 1 + r() * 4;
        }
      }
    }
  }

  // Far-bank landmark church
  const chapelT = rm.ctex("chapel", 512, 512, (g) => {
    g.fillStyle = "#e9e0cc";
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = "rgba(0,0,0,.06)";
    for (let y = 0; y < 512; y += 32) g.fillRect(0, y, 512, 2);
    for (const cx of [128, 384]) {
      g.fillStyle = "#33406b";
      g.strokeStyle = "rgba(40,30,40,.85)";
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(cx - 40, 430);
      g.lineTo(cx - 40, 190);
      g.arc(cx, 190, 40, Math.PI, 0);
      g.lineTo(cx + 40, 430);
      g.closePath();
      g.fill();
      g.stroke();
    }
  });
  const ch = mats.lam("chapel", () => ({ map: chapelT }));
  const st = mats.lam("towerstone", () => ({ map: stoneHD(rm, "tstoneHD") }));
  const sl = roofMat("#8f97a8");

  b.add(boxGeo(V(18.5, D0, 57), V(29.5, D0 + 9, 80), 6), ch);
  b.add(quad(V(18.1, D0 + 8.8, 57), V(18.1, D0 + 8.8, 80.4), V(24, D0 + 13.5, 80.4), V(24, D0 + 13.5, 57), 6, 2), sl);
  b.add(quad(V(29.9, D0 + 8.8, 80.4), V(29.9, D0 + 8.8, 57), V(24, D0 + 13.5, 57), V(24, D0 + 13.5, 80.4), 6, 2), sl);
  b.add(tri(V(18.5, D0 + 9, 80), V(29.5, D0 + 9, 80), V(24, D0 + 13.5, 80)), st);
  b.add(boxGeo(V(21.4, D0, 51.6), V(26.6, D0 + 19, 57), 4), st);
  b.add(boxGeo(V(21.1, D0 + 18.6, 51.3), V(26.9, D0 + 19.4, 57.3), 4), st);
  const spire = new THREE.ConeGeometry(4.0, 13, 4, 1);
  spire.rotateY(Math.PI / 4);
  b.add(spire, sl, new THREE.Matrix4().makeTranslation(24, D0 + 19.4 + 6.5, 54.3));

  // Mill
  const mill = mats.lam("mill", () => ({
    map: facadeHD(rm, "mill", 30, 13, { wall: "#b5543c", shutter: "#3b3f52", brick: true }),
  }));
  const millS = mats.lam("mills", () => ({
    map: facadeHD(rm, "mills", 12, 13, { wall: "#b5543c", shutter: "#3b3f52", brick: true }),
  }));
  b.add(quad(V(-58, D0, -70), V(-28, D0, -70), V(-28, D0 + 13, -70), V(-58, D0 + 13, -70)), mill);
  b.add(quad(V(-28, D0, -82), V(-58, D0, -82), V(-58, D0 + 13, -82), V(-28, D0 + 13, -82)), mill);
  b.add(quad(V(-58, D0, -82), V(-58, D0, -70), V(-58, D0 + 13, -70), V(-58, D0 + 13, -82)), millS);
  b.add(quad(V(-28, D0, -70), V(-28, D0, -82), V(-28, D0 + 13, -82), V(-28, D0 + 13, -70)), millS);
  b.add(quad(V(-58.4, D0 + 12.8, -69.6), V(-27.6, D0 + 12.8, -69.6), V(-27.6, D0 + 16.5, -76), V(-58.4, D0 + 16.5, -76), 8, 2), sl);
  b.add(quad(V(-27.6, D0 + 12.8, -82.4), V(-58.4, D0 + 12.8, -82.4), V(-58.4, D0 + 16.5, -76), V(-27.6, D0 + 16.5, -76), 8, 2), sl);
  const chim = mats.lam("chimney", () => ({ map: rm.rep(brickTex(rm), 2, 8) }));
  const soot = mats.lam("soot", () => ({ color: "#4a3442" }));
  for (const [x, z, hh] of [
    [-22, -77, 30],
    [-80, 93, 24],
  ] as const) {
    b.add(new THREE.CylinderGeometry(0.95, 1.35, hh, 14, 1, true), chim, new THREE.Matrix4().makeTranslation(x, D0 + hh / 2, z));
    b.add(new THREE.CylinderGeometry(1.15, 1.1, 1.3, 14), soot, new THREE.Matrix4().makeTranslation(x, D0 + hh + 0.3, z));
  }
  addHouse(-80, 100, Math.PI, 16, 10, 9.8, 7);

  // Valley hills
  const hill = b.markShared(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2));
  const hm = [
    mats.lam("hillA", () => ({ color: "#78b257" })),
    mats.lam("hillB", () => ({ color: "#6aa24e" })),
    mats.lam("hillC", () => ({ color: "#8bbf63" })),
  ];
  (
    [
      [-360, 250, 190, 52, 120],
      [140, 380, 240, 64, 140],
      [430, 150, 170, 48, 130],
      [-440, -130, 190, 44, 150],
      [-90, -390, 250, 58, 140],
      [320, -330, 210, 54, 130],
      [520, -60, 160, 40, 120],
      [-560, 60, 200, 46, 140],
    ] as const
  ).forEach(([x, z, sx, sy, sz], i) =>
    b.add(hill, hm[i % 3], new THREE.Matrix4().compose(V(x, D0 - 2, z), new THREE.Quaternion(), V(sx, sy, sz)), false)
  );

  // Trees & park vegetation via VegFactory
  const treeKinds = ["round", "fat", "tall", "round", "round"] as const;
  for (const bank of [-1, 1]) {
    for (let x = -130; x <= 130; x += 22) {
      if (Math.abs(x) > 12) {
        const px = x + r() * 4;
        const pz = bank * 33.6;
        if (!inTheWay(rays, px - 3, px + 3, D0, D0 + 9, pz - 3, pz + 3, true)) {
          veg.addVeg(b, pick(r, treeKinds), px, D0, pz, 7 + r() * 2.5, px * 92.7 + pz * 31.3, vegDetail);
        }
      }
    }
  }
  const scattered = vegDetail === 2 ? 45 : 100;
  for (let i = 0; i < scattered; i++) {
    const x = (r() - 0.5) * 480;
    const z = (r() < 0.5 ? -1 : 1) * (48 + r() * 190);
    if (inPark(x, z) || inMill(x, z) || inChurch(x, z) || Math.abs(x) < 16) continue;
    if (inTheWay(rays, x - 3.5, x + 3.5, D0, D0 + 11, z - 3.5, z + 3.5, true)) continue;
    veg.addVeg(b, pick(r, treeKinds), x, D0, z, 7 + r() * 4, x * 41.3 + z * 19.7, Math.min(2, vegDetail + 1) as 0 | 1 | 2);
  }
  // Park surround around the swing
  for (const [kind, x, z, h] of [
    ["round", 58, -66, 9.5],
    ["fat", 84, -64, 8],
    ["round", 54, -84, 9],
    ["tall", 88, -86, 9],
    ["round", 79, -95, 10],
    ["tall", 61, -94, 9],
  ] as const) {
    veg.addVeg(b, kind, x, D0, z, h, x * 13 + z * 7, vegDetail);
  }
  for (let x = 50; x < 92; x += 3.2) veg.addVeg(b, "hedge", x, D0, -57, 1.5, x * 17, vegDetail);
  for (const [x, z] of [
    [62, -76],
    [77, -71],
    [66, -82],
    [75, -80],
    [57, -73],
  ]) {
    veg.addVeg(b, "bush", x, D0, z, 1.3, x * 23 + z, vegDetail);
  }

  // Painted banners
  const bannerGeo = b.markShared(new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, 12, 16).translate(0, -CLOTH_H / 2, 0));
  const pAttr = bannerGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pAttr.count; i++) {
    const x = pAttr.getX(i);
    const y = pAttr.getY(i);
    const t = -y / CLOTH_H;
    pAttr.setY(i, y + 0.42 * (1 - Math.abs(x) / (CLOTH_W / 2)) * t * t);
    pAttr.setZ(i, (0.025 + 0.055 * t) * Math.sin((x / FOLD) * Math.PI * 2 + 0.6) + 0.04 * t * t);
  }
  bannerGeo.computeVertexNormals();
  const poleM = mats.lam("bannerPole", () => ({ color: "#6e4b33" }));
  const bannerTex = rm.ctex("bannerHD", 256, 512, (g) => {
    g.fillStyle = "#b8553a";
    g.fillRect(0, 0, 256, 512);
    g.strokeStyle = "#d1aa5c";
    g.lineWidth = 10;
    g.strokeRect(18, 28, 220, 456);
    g.fillStyle = "#efe2c2";
    g.beginPath();
    g.arc(128, 200, 52, 0, Math.PI * 2);
    g.fill();
  });
  const bannerM = mats.lam("bannerM", () => ({ map: bannerTex, side: THREE.DoubleSide }));
  for (const bank of [-1, 1]) {
    const m = new THREE.Matrix4().makeRotationY(bank > 0 ? Math.PI : 0).setPosition(5.4, D0, bank * 31.6);
    b.add(new THREE.CylinderGeometry(0.05, 0.06, 3.6, 8).translate(0, 1.8, 0), poleM, m);
    b.add(bannerGeo, bannerM, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 3.4, 0.08)), false);
  }

  // Procedural props replacing the 13 missing external GLBs cleanly
  const placeProp = (obj: THREE.Object3D, x: number, y: number, z: number, yaw = 0) => {
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
    b.addObject(obj, m, trimM);
  };

  const lanternProto = buildLanternPost(rm, 2.8);
  for (const bank of [-1, 1]) {
    for (let x = -120; x <= 120; x += 24) {
      if (Math.abs(x) > 6) placeProp(lanternProto, x, D0, bank * 31.0);
    }
  }
  placeProp(lanternProto, 64.5, D0, -71);

  const stallRed = buildMarketStall(rm, "#c94a3d");
  const stallGreen = buildMarketStall(rm, "#4d8b55");
  placeProp(stallRed, -14, D0, -34, 0);
  placeProp(stallGreen, -21.5, D0, -34.4, 0.1);
  placeProp(stallGreen, 16, D0, 34, Math.PI);
  placeProp(stallRed, 23.5, D0, 34.3, Math.PI);

  const cartProto = buildHandCart(rm);
  placeProp(cartProto, 17, D0, -34, 1.2);
  placeProp(cartProto, -15, D0, 33.6, 2.4);

  const benchProto = buildParkBench(rm);
  placeProp(benchProto, 20, D0, -32.2);
  placeProp(benchProto, 76.5, D0, -79.5, Math.PI);

  const canoeProto = buildWoodenCanoe(rm);
  placeProp(canoeProto, -19, 0.02, 27.6, 1.5);
  placeProp(canoeProto, 31, 0.02, -28.2, -1.4);

  const windmill = buildWindmillTower(rm);
  placeProp(windmill.group, 98, D0, 72, -0.6);

  const lilyProto = buildLilyPad(rm, 0.55);
  for (let i = 0; i < 12; i++) {
    placeProp(lilyProto, (r() - 0.5) * 120, 0.03, (r() < 0.5 ? -1 : 1) * (27.2 + r() * 2.2), r() * 6);
  }

  const flowers = [
    buildFlowerCluster(rm, "#e11d48"),
    buildFlowerCluster(rm, "#eab308"),
    buildFlowerCluster(rm, "#9333ea"),
  ];
  for (let i = 0; i < 20; i++) {
    const fx = 56 + r() * 30;
    const fz = -60 - r() * 32;
    if (Math.hypot(fx - 70, fz + 75) > 4) {
      placeProp(flowers[i % 3], fx, D0, fz, r() * 6);
    }
  }

  b.build(root, true);
}
