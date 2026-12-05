import * as THREE from "three";
import { ResourceManager } from "@engine/core/ResourceManager";
import { applyStyleShader } from "@engine/render/shade";
import { Batch, MatLibrary, VegFactory, type VegKind } from "@engine/world/build";
import type { StylePresetId } from "@engine/core/types";

const mat = (
  rm: ResourceManager,
  color: string,
  style: StylePresetId = "cartoon-3d-ink",
  spec = 0
) => rm.trackMaterial(applyStyleShader(new THREE.MeshLambertMaterial({ color }), style, spec));

export function buildParkBench(
  rm: ResourceManager,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const woodM = mat(rm, "#8b5a3c", style);
  const ironM = mat(rm, "#27272a", style, 0.2);

  const seat = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(1.9, 0.1, 0.55)),
    woodM
  );
  seat.position.y = 0.48;
  seat.castShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(1.9, 0.48, 0.08)),
    woodM
  );
  back.position.set(0, 0.78, -0.24);
  back.rotation.x = -0.15;
  back.castShadow = true;
  g.add(back);

  for (const sx of [-0.78, 0.78]) {
    const leg = new THREE.Mesh(
      rm.trackGeometry(new THREE.BoxGeometry(0.1, 0.48, 0.52)),
      ironM
    );
    leg.position.set(sx, 0.24, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  return g;
}

export function buildLanternPost(
  rm: ResourceManager,
  height = 2.8,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const ironM = mat(rm, "#1e293b", style, 0.25);
  const glowM = rm.trackMaterial(new THREE.MeshBasicMaterial({ color: "#fde68a" }));

  const post = new THREE.Mesh(
    rm.trackGeometry(new THREE.CylinderGeometry(0.06, 0.1, height, 8)),
    ironM
  );
  post.position.y = height / 2;
  post.castShadow = true;
  g.add(post);

  const cage = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(0.32, 0.42, 0.32)),
    glowM
  );
  cage.position.y = height + 0.18;
  g.add(cage);

  const cap = new THREE.Mesh(
    rm.trackGeometry(new THREE.ConeGeometry(0.28, 0.24, 4)),
    ironM
  );
  cap.rotation.y = Math.PI / 4;
  cap.position.y = height + 0.48;
  g.add(cap);
  return g;
}

export function buildFlowerCluster(
  rm: ResourceManager,
  petalColor = "#e11d48",
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const stemM = mat(rm, "#3f7d3a", style);
  const petalM = mat(rm, petalColor, style);
  const centerM = mat(rm, "#facc15", style);

  const offsets: Array<[number, number, number]> = [
    [0, 0.24, 0],
    [-0.14, 0.19, 0.1],
    [0.14, 0.21, -0.09],
  ];
  for (const [ox, oy, oz] of offsets) {
    const stem = new THREE.Mesh(
      rm.trackGeometry(new THREE.CylinderGeometry(0.02, 0.025, oy, 6)),
      stemM
    );
    stem.position.set(ox, oy / 2, oz);
    g.add(stem);

    const bloom = new THREE.Mesh(
      rm.trackGeometry(new THREE.SphereGeometry(0.09, 8, 6)),
      petalM
    );
    bloom.scale.set(1.2, 0.55, 1.2);
    bloom.position.set(ox, oy + 0.02, oz);
    g.add(bloom);

    const disc = new THREE.Mesh(
      rm.trackGeometry(new THREE.SphereGeometry(0.04, 6, 5)),
      centerM
    );
    disc.position.set(ox, oy + 0.05, oz);
    g.add(disc);
  }
  return g;
}

export function buildGrassClump(
  rm: ResourceManager,
  large = false,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const grassM = mat(rm, "#579e43", style);
  const count = large ? 7 : 5;
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI * 2) / count;
    const h = (large ? 0.55 : 0.34) * (0.85 + (i % 2) * 0.2);
    const blade = new THREE.Mesh(
      rm.trackGeometry(new THREE.ConeGeometry(0.05, h, 4)),
      grassM
    );
    blade.position.set(Math.cos(a) * 0.09, h / 2, Math.sin(a) * 0.09);
    blade.rotation.set(Math.sin(a) * 0.24, a, -Math.cos(a) * 0.24);
    g.add(blade);
  }
  return g;
}

export function buildLilyPad(
  rm: ResourceManager,
  radius = 0.55,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const padM = mat(rm, "#4d9c45", style);
  const pad = new THREE.Mesh(
    rm.trackGeometry(new THREE.CylinderGeometry(radius, radius, 0.04, 14, 1, false, 0.35, Math.PI * 1.8)),
    padM
  );
  pad.position.y = 0.02;
  g.add(pad);
  return g;
}

export function buildStandaloneTree(
  rm: ResourceManager,
  kind: VegKind = "round",
  height = 5.5,
  seed = 101
): THREE.Group {
  const g = new THREE.Group();
  const mats = new MatLibrary(rm);
  const veg = new VegFactory(rm, mats);
  const batch = new Batch(rm);
  veg.addVeg(batch, kind, 0, 0, 0, height, seed, 1);
  batch.build(g, true);
  return g;
}

export function buildOfficeDeskAndChair(
  rm: ResourceManager,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const topM = mat(rm, "#c49a6c", style);
  const frameM = mat(rm, "#334155", style);
  const screenM = mat(rm, "#38bdf8", style, 0.3);

  const top = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(1.8, 0.08, 0.9)),
    topM
  );
  top.position.y = 0.76;
  top.castShadow = true;
  g.add(top);

  for (const sx of [-0.8, 0.8]) {
    for (const sz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(
        rm.trackGeometry(new THREE.BoxGeometry(0.07, 0.76, 0.07)),
        frameM
      );
      leg.position.set(sx, 0.38, sz);
      g.add(leg);
    }
  }

  const monitor = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(0.75, 0.44, 0.05)),
    screenM
  );
  monitor.position.set(0, 1.08, -0.2);
  g.add(monitor);

  const chair = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(0.55, 0.48, 0.55)),
    frameM
  );
  chair.position.set(0, 0.24, 0.78);
  g.add(chair);
  return g;
}
