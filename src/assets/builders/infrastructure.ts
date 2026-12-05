import * as THREE from "three";
import { ResourceManager } from "@engine/core/ResourceManager";
import { applyStyleShader } from "@engine/render/shade";
import { asphaltRoadHD, concreteHD } from "@engine/world/paint";
import type { StylePresetId } from "@engine/core/types";

const mat = (
  rm: ResourceManager,
  color: string,
  style: StylePresetId = "cartoon-3d-ink",
  spec = 0
) => rm.trackMaterial(applyStyleShader(new THREE.MeshLambertMaterial({ color }), style, spec));

export function buildRoadSegment(
  rm: ResourceManager,
  length = 24,
  width = 8,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const roadTex = asphaltRoadHD(rm);
  roadTex.repeat.set(1, Math.max(1, length / 8));
  const roadM = rm.trackMaterial(
    applyStyleShader(new THREE.MeshLambertMaterial({ map: roadTex }), style)
  );
  const curbM = mat(rm, "#cbd5e1", style);

  const deck = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(width, 0.16, length)),
    roadM
  );
  deck.position.y = 0.08;
  deck.receiveShadow = true;
  g.add(deck);

  for (const sx of [-1, 1]) {
    const curb = new THREE.Mesh(
      rm.trackGeometry(new THREE.BoxGeometry(0.45, 0.24, length)),
      curbM
    );
    curb.position.set(sx * (width / 2 + 0.22), 0.12, 0);
    curb.receiveShadow = true;
    g.add(curb);
  }
  return g;
}

export function buildIntersection(
  rm: ResourceManager,
  size = 12,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const asphaltM = mat(rm, "#3a404a", style);
  const stripeM = mat(rm, "#f8fafc", style);

  const base = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(size, 0.16, size)),
    asphaltM
  );
  base.position.y = 0.08;
  base.receiveShadow = true;
  g.add(base);

  for (let i = -3; i <= 3; i++) {
    const stripe = new THREE.Mesh(
      rm.trackGeometry(new THREE.BoxGeometry(0.45, 0.02, 1.5)),
      stripeM
    );
    stripe.position.set(i * 1.1, 0.17, size * 0.42);
    g.add(stripe);
    const stripe2 = stripe.clone();
    stripe2.position.set(i * 1.1, 0.17, -size * 0.42);
    g.add(stripe2);
  }
  return g;
}

export function buildStreetlight(
  rm: ResourceManager,
  height = 5.2,
  lit = true,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const poleM = mat(rm, "#27303d", style, 0.25);
  const lampM = rm.trackMaterial(
    new THREE.MeshBasicMaterial({ color: lit ? "#fff2c6" : "#94a3b8" })
  );

  const pole = new THREE.Mesh(
    rm.trackGeometry(new THREE.CylinderGeometry(0.09, 0.15, height, 10)),
    poleM
  );
  pole.position.y = height / 2;
  pole.castShadow = true;
  g.add(pole);

  const arm = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(1.1, 0.1, 0.1)),
    poleM
  );
  arm.position.set(0.45, height - 0.15, 0);
  g.add(arm);

  const bulb = new THREE.Mesh(rm.trackGeometry(new THREE.SphereGeometry(0.22, 10, 8)), lampM);
  bulb.position.set(0.95, height - 0.3, 0);
  g.add(bulb);
  return g;
}

export function buildBridgeSpan(
  rm: ResourceManager,
  length = 26,
  width = 5.4,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const deckTex = concreteHD(rm);
  deckTex.repeat.set(1, 3);
  const deckM = rm.trackMaterial(
    applyStyleShader(new THREE.MeshLambertMaterial({ map: deckTex }), style)
  );
  const steelM = mat(rm, "#475569", style, 0.25);
  const cableM = mat(rm, "#1e293b", style, 0.3);

  const deck = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(width, 0.48, length)),
    deckM
  );
  deck.receiveShadow = true;
  deck.castShadow = true;
  g.add(deck);

  // Two suspension towers + parabolic main cables
  for (const sz of [-length * 0.32, length * 0.32]) {
    for (const sx of [-width * 0.48, width * 0.48]) {
      const tower = new THREE.Mesh(
        rm.trackGeometry(new THREE.BoxGeometry(0.45, 7.2, 0.55)),
        steelM
      );
      tower.position.set(sx, 3.6, sz);
      tower.castShadow = true;
      g.add(tower);
    }
    const cross = new THREE.Mesh(
      rm.trackGeometry(new THREE.BoxGeometry(width, 0.42, 0.45)),
      steelM
    );
    cross.position.set(0, 6.8, sz);
    cross.castShadow = true;
    g.add(cross);
  }

  for (const sx of [-width * 0.48, width * 0.48]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const z = (u - 0.5) * length;
      const spanU = (z / (length * 0.32));
      const y = Math.abs(z) <= length * 0.32
        ? 1.1 + 5.7 * spanU * spanU
        : 6.8 * Math.max(0, 1 - (Math.abs(z) - length * 0.32) / (length * 0.22));
      pts.push(new THREE.Vector3(sx, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      rm.trackGeometry(new THREE.TubeGeometry(curve, 24, 0.08, 6, false)),
      cableM
    );
    tube.castShadow = true;
    g.add(tube);

    // Hanger rods
    for (let i = 3; i <= 21; i += 2) {
      const p = pts[i];
      const h = Math.max(0.2, p.y - 0.2);
      const hanger = new THREE.Mesh(
        rm.trackGeometry(new THREE.CylinderGeometry(0.03, 0.03, h, 6)),
        cableM
      );
      hanger.position.set(sx, 0.2 + h / 2, p.z);
      g.add(hanger);
    }
  }

  return g;
}

export function buildArchBridge(
  rm: ResourceManager,
  length = 22,
  width = 5,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const stoneM = mat(rm, "#b8afa0", style);
  const deck = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(width, 0.55, length)),
    stoneM
  );
  deck.position.y = 3.2;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  for (const sx of [-width * 0.45, width * 0.45]) {
    const wall = new THREE.Mesh(
      rm.trackGeometry(new THREE.BoxGeometry(0.28, 0.9, length)),
      stoneM
    );
    wall.position.set(sx, 3.8, 0);
    wall.castShadow = true;
    g.add(wall);
  }

  const archPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = (i / 18) * Math.PI;
    archPts.push(new THREE.Vector3(0, Math.sin(t) * 2.8, -Math.cos(t) * (length * 0.42)));
  }
  const rib = new THREE.Mesh(
    rm.trackGeometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 18, 0.45, 8, false)),
    stoneM
  );
  rib.scale.set(width * 0.85, 1, 1);
  rib.castShadow = true;
  g.add(rib);

  return g;
}

export function buildTunnelPortal(
  rm: ResourceManager,
  width = 9,
  height = 6.2,
  depth = 10,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const concM = mat(rm, "#94a3b8", style);
  const darkM = mat(rm, "#0f172a", style);

  const left = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(1.6, height, depth)),
    concM
  );
  left.position.set(-width / 2, height / 2, 0);
  left.castShadow = true;
  g.add(left);

  const right = left.clone();
  right.position.x = width / 2;
  g.add(right);

  const lintel = new THREE.Mesh(
    rm.trackGeometry(new THREE.BoxGeometry(width + 1.8, 1.6, depth)),
    concM
  );
  lintel.position.set(0, height + 0.4, 0);
  lintel.castShadow = true;
  g.add(lintel);

  const voidWall = new THREE.Mesh(
    rm.trackGeometry(new THREE.PlaneGeometry(width - 1.5, height)),
    darkM
  );
  voidWall.position.set(0, height / 2, -depth * 0.45);
  g.add(voidWall);
  return g;
}

export function buildRailTrack(
  rm: ResourceManager,
  length = 20,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const woodM = mat(rm, "#6f4e37", style);
  const railM = mat(rm, "#64748b", style, 0.35);

  const count = Math.max(4, Math.floor(length / 0.8));
  for (let i = 0; i < count; i++) {
    const z = -length / 2 + (i + 0.5) * (length / count);
    const sleeper = new THREE.Mesh(
      rm.trackGeometry(new THREE.BoxGeometry(2.4, 0.14, 0.26)),
      woodM
    );
    sleeper.position.set(0, 0.07, z);
    sleeper.receiveShadow = true;
    g.add(sleeper);
  }
  for (const sx of [-0.75, 0.75]) {
    const rail = new THREE.Mesh(
      rm.trackGeometry(new THREE.BoxGeometry(0.12, 0.16, length)),
      railM
    );
    rail.position.set(sx, 0.2, 0);
    rail.castShadow = true;
    g.add(rail);
  }
  return g;
}
