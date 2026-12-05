import * as THREE from "three";
import { ResourceManager } from "@engine/core/ResourceManager";
import { applyStyleShader } from "@engine/render/shade";
import type { StylePresetId } from "@engine/core/types";

const mat = (
  rm: ResourceManager,
  color: string,
  style: StylePresetId = "cartoon-3d-ink",
  spec = 0
) => rm.trackMaterial(applyStyleShader(new THREE.MeshLambertMaterial({ color }), style, spec));

const addBox = (
  rm: ResourceManager,
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  m: THREE.Material,
  cast = true
) => {
  const mesh = new THREE.Mesh(rm.trackGeometry(new THREE.BoxGeometry(w, h, d)), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

export interface BuildingOptions {
  width?: number;
  height?: number;
  depth?: number;
  wallColor?: string;
  roofColor?: string;
  style?: StylePresetId;
}

export function buildGabledHouse(
  rm: ResourceManager,
  opts: BuildingOptions = {}
): THREE.Group {
  const g = new THREE.Group();
  const w = opts.width ?? 6.4;
  const h = opts.height ?? 5.6;
  const d = opts.depth ?? 7.2;
  const style = opts.style ?? "cartoon-3d-ink";

  const wallM = mat(rm, opts.wallColor ?? "#efe4d2", style);
  const roofM = mat(rm, opts.roofColor ?? "#b85042", style);
  const trimM = mat(rm, "#6c4b37", style);
  const winM = mat(rm, "#4e6d8a", style, 0.25);

  addBox(rm, g, w, h, d, 0, h / 2, 0, wallM);

  const roofH = Math.max(1.8, h * 0.42);
  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.56, 0);
  shape.lineTo(w * 0.56, 0);
  shape.lineTo(0, roofH);
  shape.closePath();
  const roofGeo = rm.trackGeometry(
    new THREE.ExtrudeGeometry(shape, { depth: d * 1.06, bevelEnabled: false })
  );
  roofGeo.translate(0, h, -d * 0.53);
  const roof = new THREE.Mesh(roofGeo, roofM);
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Front door & windows
  addBox(rm, g, 1.1, 2.2, 0.14, 0, 1.1, d / 2 + 0.04, trimM, false);
  for (const sx of [-1, 1]) {
    addBox(rm, g, 0.95, 1.05, 0.12, sx * (w * 0.28), h * 0.62, d / 2 + 0.04, winM, false);
    addBox(rm, g, 0.95, 1.05, 0.12, sx * (w * 0.28), h * 0.62, -d / 2 - 0.04, winM, false);
  }
  return g;
}

export function buildChurchBuilding(
  rm: ResourceManager,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const stoneM = mat(rm, "#cfc6b4", style);
  const slateM = mat(rm, "#4f5666", style);
  const doorM = mat(rm, "#5c3d2a", style);

  // Nave
  addBox(rm, g, 9, 8.5, 15, 0, 4.25, 0, stoneM);
  const roofGeo = rm.trackGeometry(new THREE.ConeGeometry(6.8, 4.2, 4));
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, slateM);
  roof.scale.set(1, 1, 1.7);
  roof.position.set(0, 10.6, 0);
  roof.castShadow = true;
  g.add(roof);

  // Bell tower + spire
  addBox(rm, g, 4.8, 17, 4.8, 0, 8.5, 7.2, stoneM);
  const spire = new THREE.Mesh(rm.trackGeometry(new THREE.ConeGeometry(3.2, 9.5, 4)), slateM);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, 21.7, 7.2);
  spire.castShadow = true;
  g.add(spire);

  addBox(rm, g, 1.8, 3.2, 0.2, 0, 1.6, 9.65, doorM, false);
  return g;
}

export function buildFactoryHall(
  rm: ResourceManager,
  opts: BuildingOptions = {}
): THREE.Group {
  const g = new THREE.Group();
  const w = opts.width ?? 16;
  const h = opts.height ?? 7.5;
  const d = opts.depth ?? 12;
  const style = opts.style ?? "cartoon-3d-ink";

  const brickM = mat(rm, opts.wallColor ?? "#a85241", style);
  const steelM = mat(rm, "#475569", style, 0.2);
  const glassM = mat(rm, "#7cc4fa", style, 0.3);
  const stackM = mat(rm, "#57534e", style);

  addBox(rm, g, w, h, d, 0, h / 2, 0, brickM);
  // Sawtooth roof bays
  const bays = 3;
  const bayW = w / bays;
  for (let i = 0; i < bays; i++) {
    const x0 = -w / 2 + bayW * (i + 0.5);
    const roof = new THREE.Mesh(
      rm.trackGeometry(new THREE.CylinderGeometry(bayW * 0.52, bayW * 0.52, d * 1.02, 3)),
      steelM
    );
    roof.rotation.x = Math.PI / 2;
    roof.position.set(x0, h + bayW * 0.26, 0);
    roof.castShadow = true;
    g.add(roof);
  }
  // High clerestory windows
  addBox(rm, g, w * 0.84, 1.4, 0.14, 0, h * 0.72, d / 2 + 0.04, glassM, false);
  // Smokestack
  const stack = new THREE.Mesh(
    rm.trackGeometry(new THREE.CylinderGeometry(0.65, 0.95, h + 6.5, 14)),
    stackM
  );
  stack.position.set(-w * 0.36, (h + 6.5) / 2, -d * 0.32);
  stack.castShadow = true;
  g.add(stack);

  return g;
}

export function buildLabFacility(
  rm: ResourceManager,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const concreteM = mat(rm, "#e2e8f0", style);
  const accentM = mat(rm, "#0284c7", style);
  const glassM = mat(rm, "#7dd3fc", style, 0.35);

  addBox(rm, g, 14, 6.2, 10, 0, 3.1, 0, concreteM);
  addBox(rm, g, 14.4, 0.5, 10.4, 0, 6.4, 0, accentM);
  addBox(rm, g, 11.6, 2.4, 0.15, 0, 3.5, 5.05, glassM, false);
  const dome = new THREE.Mesh(
    rm.trackGeometry(new THREE.SphereGeometry(2.6, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    concreteM
  );
  dome.position.set(3.2, 6.6, -1.2);
  dome.castShadow = true;
  g.add(dome);
  return g;
}

export function buildApartmentBlock(
  rm: ResourceManager,
  floors = 4,
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const w = 9;
  const h = floors * 3.1;
  const d = 7.5;
  const wallM = mat(rm, "#d6ccb8", style);
  const trimM = mat(rm, "#57534e", style);
  const winM = mat(rm, "#6082a3", style, 0.2);

  addBox(rm, g, w, h, d, 0, h / 2, 0, wallM);
  addBox(rm, g, w + 0.4, 0.45, d + 0.4, 0, h + 0.2, 0, trimM);
  for (let fl = 0; fl < floors; fl++) {
    const y = 1.6 + fl * 3.1;
    for (const sx of [-2.7, 0, 2.7]) {
      addBox(rm, g, 1.35, 1.45, 0.12, sx, y, d / 2 + 0.04, winM, false);
    }
  }
  return g;
}

export function buildMarketStall(
  rm: ResourceManager,
  roofColor = "#d9534f",
  style: StylePresetId = "cartoon-3d-ink"
): THREE.Group {
  const g = new THREE.Group();
  const woodM = mat(rm, "#8b5a3c", style);
  const clothM = mat(rm, roofColor, style);
  const crateM = mat(rm, "#c49a6c", style);

  addBox(rm, g, 2.8, 0.9, 1.4, 0, 0.45, 0, woodM);
  for (const sx of [-1.25, 1.25]) {
    for (const sz of [-0.6, 0.6]) {
      addBox(rm, g, 0.12, 2.3, 0.12, sx, 1.15, sz, woodM);
    }
  }
  const canopy = addBox(rm, g, 3.1, 0.16, 1.9, 0, 2.35, 0, clothM);
  canopy.rotation.x = 0.14;
  addBox(rm, g, 0.65, 0.4, 0.55, -0.7, 1.1, 0, crateM);
  addBox(rm, g, 0.65, 0.4, 0.55, 0.65, 1.1, 0, crateM);
  return g;
}

export function buildWindmillTower(
  rm: ResourceManager,
  style: StylePresetId = "cartoon-3d-ink"
): { group: THREE.Group; blades: THREE.Group } {
  const g = new THREE.Group();
  const towerM = mat(rm, "#e8decb", style);
  const capM = mat(rm, "#52525b", style);
  const woodM = mat(rm, "#7c4f31", style);
  const sailM = mat(rm, "#f5f5f4", style);

  const tower = new THREE.Mesh(
    rm.trackGeometry(new THREE.CylinderGeometry(1.4, 2.4, 8.5, 12)),
    towerM
  );
  tower.position.y = 4.25;
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);

  const cap = new THREE.Mesh(rm.trackGeometry(new THREE.ConeGeometry(1.75, 2.2, 12)), capM);
  cap.position.y = 9.5;
  cap.castShadow = true;
  g.add(cap);

  const blades = new THREE.Group();
  blades.position.set(0, 7.9, 1.65);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    addBox(rm, arm, 0.16, 3.6, 0.12, 0, 1.8, 0, woodM);
    addBox(rm, arm, 0.72, 2.7, 0.05, 0.36, 2.1, 0.05, sailM);
    blades.add(arm);
  }
  g.add(blades);

  return { group: g, blades };
}
