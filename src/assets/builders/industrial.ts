import * as THREE from "three";
import { ResourceManager } from "@engine/core/ResourceManager";
import { applyStyleShader } from "@engine/render/shade";
import { safetyStripeHD } from "@engine/world/paint";
import type { StylePresetId } from "@engine/core/types";

const mat = (
  rm: ResourceManager,
  color: string,
  style: StylePresetId = "cartoon-3d-ink",
  spec = 0
) => rm.trackMaterial(applyStyleShader(new THREE.MeshLambertMaterial({ color }), style, spec));

export function buildTowerCrane(
  rm: ResourceManager,
  height = 18,
  jibLength = 14,
  style: StylePresetId = "cartoon-3d-ink"
): { group: THREE.Group; jib: THREE.Group } {
  const g = new THREE.Group();
  const yellowM = mat(rm, "#f59e0b", style, 0.15);
  const darkM = mat(rm, "#334155", style, 0.2);

  const base = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(3.2, 0.7, 3.2)),
    darkM
  );
  base.position.y = 0.35;
  base.castShadow = true;
  g.add(base);

  const mast = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(1.1, height, 1.1)),
    yellowM
  );
  mast.position.y = height / 2;
  mast.castShadow = true;
  g.add(mast);

  const jib = new THREE.Group();
  jib.position.y = height;

  const boom = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(0.7, 0.8, jibLength + 4)),
    yellowM
  );
  boom.position.z = jibLength * 0.35 - 1;
  boom.castShadow = true;
  jib.add(boom);

  const counterWeight = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(1.5, 1.3, 2.2)),
    darkM
  );
  counterWeight.position.z = -3.4;
  counterWeight.castShadow = true;
  jib.add(counterWeight);

  const cable = new THREE.Mesh(
    rm.trackGeometry(new THREE.CylinderGeometry(0.04, 0.04, 5.2, 6)),
    darkM
  );
  cable.position.set(0, -2.8, jibLength * 0.65);
  jib.add(cable);

  g.add(jib);
  return { group: g, jib };
}

export function buildSafetyBarrier(
  rm: ResourceManager,
  width = 2.6,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const stripeTex = safetyStripeHD(rm);
  const boardM = rm.trackMaterial(
    applyStyleShader(new THREE.MeshLambertMaterial({ map: stripeTex }), style)
  );
  const legM = mat(rm, "#334155", style);

  const board = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(width, 0.42, 0.12)),
    boardM
  );
  board.position.y = 0.78;
  board.castShadow = true;
  g.add(board);

  for (const sx of [-width * 0.4, width * 0.4]) {
    const leg = new THREE.Mesh(
      rm.trackGeometry(new THREE.BoxGeometry(0.14, 1.0, 0.65)),
      legM
    );
    leg.position.set(sx, 0.5, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  return g;
}

export function buildScaffolding(
  rm: ResourceManager,
  bays = 2,
  levels = 3,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const steelM = mat(rm, "#64748b", style, 0.25);
  const plankM = mat(rm, "#b48356", style);
  const bayW = 2.5;
  const levelH = 2.2;
  const depth = 1.3;

  for (let b = 0; b <= bays; b++) {
    const x = -bays * bayW * 0.5 + b * bayW;
    for (const sz of [-depth / 2, depth / 2]) {
      const post = new THREE.Mesh(
        rm.trackGeometry(new THREE.CylinderGeometry(0.05, 0.05, levels * levelH, 6)),
        steelM
      );
      post.position.set(x, (levels * levelH) / 2, sz);
      post.castShadow = true;
      g.add(post);
    }
  }
  for (let l = 1; l <= levels; l++) {
    const deck = new THREE.Mesh(
      rm.trackGeometry(new THREE.BoxGeometry(bays * bayW + 0.2, 0.1, depth)),
      plankM
    );
    deck.position.y = l * levelH;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);
  }
  return g;
}

export function buildSedanCar(
  rm: ResourceManager,
  bodyColor = "#dc2626",
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const bodyM = mat(rm, bodyColor, style, 0.25);
  const cabinM = mat(rm, "#1e293b", style, 0.3);
  const wheelM = mat(rm, "#18181b", style);

  const chassis = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(1.9, 0.72, 4.1)),
    bodyM
  );
  chassis.position.y = 0.65;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  g.add(chassis);

  const cabin = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(1.62, 0.68, 2.1)),
    cabinM
  );
  cabin.position.set(0, 1.3, -0.15);
  cabin.castShadow = true;
  g.add(cabin);

  for (const sx of [-0.95, 0.95]) {
    for (const sz of [-1.25, 1.25]) {
      const wheel = new THREE.Mesh(
        rm.trackGeometry(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14)),
        wheelM
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, 0.36, sz);
      wheel.castShadow = true;
      g.add(wheel);
    }
  }
  return g;
}

export function buildExcavator(
  rm: ResourceManager,
  style: StylePresetId = "cartoon-3d-ink"
): { group: THREE.Group; arm: THREE.Group } {
  const g = new THREE.Group();
  const yellowM = mat(rm, "#eab308", style, 0.15);
  const darkM = mat(rm, "#1e293b", style);

  for (const sx of [-1.05, 1.05]) {
    const track = new THREE.Mesh(
      rm.trackGeometry(new THREE.BoxGeometry(0.55, 0.65, 3.2)),
      darkM
    );
    track.position.set(sx, 0.33, 0);
    track.castShadow = true;
    g.add(track);
  }

  const cab = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(2.1, 1.65, 2.3)),
    yellowM
  );
  cab.position.set(0, 1.45, -0.2);
  cab.castShadow = true;
  g.add(cab);

  const arm = new THREE.Group();
  arm.position.set(0.45, 1.35, 0.8);
  const boom = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(0.36, 0.42, 2.6)),
    yellowM
  );
  boom.position.set(0, 0.9, 1.0);
  boom.rotation.x = -0.65;
  boom.castShadow = true;
  arm.add(boom);

  const bucket = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(0.75, 0.55, 0.7)),
    darkM
  );
  bucket.position.set(0, 0.35, 2.4);
  bucket.castShadow = true;
  arm.add(bucket);

  g.add(arm);
  return { group: g, arm };
}

export function buildHandCart(
  rm: ResourceManager,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const woodM = mat(rm, "#8c5b3b", style);
  const ironM = mat(rm, "#374151", style, 0.25);

  const bed = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(1.05, 0.35, 1.55)),
    woodM
  );
  bed.position.y = 0.55;
  bed.castShadow = true;
  g.add(bed);

  for (const sx of [-0.6, 0.6]) {
    const wheel = new THREE.Mesh(
      rm.trackGeometry(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 12)),
      ironM
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx, 0.32, 0);
    wheel.castShadow = true;
    g.add(wheel);
  }
  return g;
}

export function buildWoodenCanoe(
  rm: ResourceManager,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const woodM = mat(rm, "#9c633b", style);
  const hull = new THREE.Mesh(
    rm.trackGeometry(new THREE.CapsuleGeometry(0.38, 2.6, 6, 12)),
    woodM
  );
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(1.2, 1, 0.55);
  hull.position.y = 0.22;
  hull.castShadow = true;
  g.add(hull);
  return g;
}

export function buildGearWheel(
  rm: ResourceManager,
  radius = 1.2,
  teeth = 12,
  color = "#64748b",
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const metalM = mat(rm, color, style, 0.35);

  const disc = new THREE.Mesh(
    rm.trackGeometry(new THREE.CylinderGeometry(radius * 0.86, radius * 0.86, 0.28, 24)),
    metalM
  );
  disc.rotation.x = Math.PI / 2;
  disc.castShadow = true;
  g.add(disc);

  for (let i = 0; i < teeth; i++) {
    const a = (i * Math.PI * 2) / teeth;
    const tooth = new THREE.Mesh(
      rm.trackGeometry(new THREE.BoxGeometry(radius * 0.22, radius * 0.28, 0.26)),
      metalM
    );
    tooth.position.set(Math.cos(a) * radius * 0.94, Math.sin(a) * radius * 0.94, 0);
    tooth.rotation.z = a - Math.PI / 2;
    tooth.castShadow = true;
    g.add(tooth);
  }
  return g;
}

export function buildPistonAssembly(
  rm: ResourceManager,
  style: StylePresetId = "cartoon-3d-ink"
): { group: THREE.Group; rod: THREE.Mesh; head: THREE.Mesh } {
  const g = new THREE.Group();
  const steelM = mat(rm, "#94a3b8", style, 0.35);
  const darkM = mat(rm, "#334155", style, 0.25);

  const sleeve = new THREE.Mesh(
    rm.trackGeometry(new THREE.CylinderGeometry(0.42, 0.42, 1.5, 14)),
    darkM
  );
  sleeve.position.y = 0.75;
  sleeve.castShadow = true;
  g.add(sleeve);

  const rod = new THREE.Mesh(
    rm.trackGeometry(new THREE.CylinderGeometry(0.16, 0.16, 1.4, 12)),
    steelM
  );
  rod.position.y = 1.65;
  rod.castShadow = true;
  g.add(rod);

  const head = new THREE.Mesh(
    rm.trackGeometry(new THREE.CylinderGeometry(0.36, 0.36, 0.35, 14)),
    steelM
  );
  head.position.y = 2.35;
  head.castShadow = true;
  g.add(head);

  return { group: g, rod, head };
}

export function buildForceArrow(
  rm: ResourceManager,
  color = "#ef4444",
  length = 2.2,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const arrowM = mat(rm, color, style, 0.15);

  const shaft = new THREE.Mesh(
    rm.trackGeometry(new THREE.CylinderGeometry(0.08, 0.08, length * 0.72, 10)),
    arrowM
  );
  shaft.position.y = length * 0.36;
  shaft.castShadow = true;
  g.add(shaft);

  const tip = new THREE.Mesh(
    rm.trackGeometry(new THREE.ConeGeometry(0.24, length * 0.28, 12)),
    arrowM
  );
  tip.position.y = length * 0.86;
  tip.castShadow = true;
  g.add(tip);

  return g;
}
