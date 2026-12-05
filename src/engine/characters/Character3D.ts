import * as THREE from "three";
import { twoTone } from "../render/shade";
import { ResourceManager } from "../core/ResourceManager";
import { SKINS } from "./toon";

export type Character3DRole =
  | "engineer"
  | "worker"
  | "scientist"
  | "citizen"
  | "soldier"
  | "pilot";

export type Character3DAction =
  | "idle"
  | "walk"
  | "talk"
  | "point"
  | "work"
  | "wave"
  | "cheer"
  | "sit";

export interface Character3DOptions {
  role?: Character3DRole;
  variant?: number;
  scale?: number;
  shirtColor?: string;
  pantsColor?: string;
  skinColor?: string;
  hatColor?: string;
  hasHat?: boolean;
  hasVest?: boolean;
  hasGlasses?: boolean;
}

export interface Character3DRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  pose: (action: Character3DAction, phase: number, talkOpen?: number) => void;
}

const ROLE_COLORS: Record<
  Character3DRole,
  { shirt: string; pants: string; hat: string; hasHat: boolean; hasVest: boolean }
> = {
  engineer: { shirt: "#35608a", pants: "#38414f", hat: "#f2b705", hasHat: true, hasVest: true },
  worker: { shirt: "#d96b27", pants: "#33475b", hat: "#f7b801", hasHat: true, hasVest: true },
  scientist: { shirt: "#f0f3f7", pants: "#374151", hat: "#2f2a28", hasHat: false, hasVest: false },
  citizen: { shirt: "#457b9d", pants: "#2b2d42", hat: "#5c3d2e", hasHat: false, hasVest: false },
  soldier: { shirt: "#357650", pants: "#3d4440", hat: "#2c2f36", hasHat: true, hasVest: false },
  pilot: { shirt: "#284b63", pants: "#22333b", hat: "#d9e4ec", hasHat: true, hasVest: false },
};

/**
 * Stylized 3D rigged humanoid built purely from clean, shadow-casting geometric primitives
 * using the shared twoTone shading system and full ResourceManager tracking.
 */
export function createCharacter3D(
  resources: ResourceManager,
  opts: Character3DOptions = {}
): Character3DRig {
  const role = opts.role ?? "engineer";
  const v = opts.variant ?? 0;
  const preset = ROLE_COLORS[role];

  const shirtCol = opts.shirtColor ?? preset.shirt;
  const pantsCol = opts.pantsColor ?? preset.pants;
  const skinCol = opts.skinColor ?? SKINS[v % SKINS.length];
  const hatCol = opts.hatColor ?? preset.hat;
  const hasHat = opts.hasHat ?? preset.hasHat;
  const hasVest = opts.hasVest ?? preset.hasVest;

  const mat = (col: string, spec = 0) =>
    resources.trackMaterial(
      twoTone(new THREE.MeshLambertMaterial({ color: col }), spec)
    );

  const skinM = mat(skinCol);
  const shirtM = mat(shirtCol);
  const pantsM = mat(pantsCol);
  const bootM = mat("#262228");
  const hatM = mat(hatCol);
  const eyeM = mat("#1d1624");
  const vestM = mat("#f2a922");

  const trackMesh = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const mesh = new THREE.Mesh(resources.trackGeometry(g), m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.88;
  root.add(hips);

  const torso = new THREE.Group();
  hips.add(torso);

  const chest = trackMesh(new THREE.CapsuleGeometry(0.2, 0.34, 6, 14), shirtM);
  chest.scale.set(1.12, 1, 0.72);
  chest.position.y = 0.28;
  torso.add(chest);

  if (hasVest) {
    const vest = trackMesh(new THREE.CylinderGeometry(0.22, 0.23, 0.38, 14), vestM);
    vest.scale.set(1.12, 1, 0.74);
    vest.position.y = 0.27;
    torso.add(vest);
  }

  const head = new THREE.Group();
  head.position.y = 0.62;
  torso.add(head);

  const skull = trackMesh(new THREE.SphereGeometry(0.21, 18, 14), skinM);
  skull.scale.set(0.96, 1.04, 0.94);
  skull.position.y = 0.2;
  head.add(skull);

  for (const sx of [-1, 1]) {
    const eye = trackMesh(new THREE.SphereGeometry(0.024, 10, 8), eyeM);
    eye.position.set(sx * 0.072, 0.21, 0.185);
    eye.castShadow = false;
    head.add(eye);
  }

  if (opts.hasGlasses) {
    const rimM = mat("#1e293b");
    for (const sx of [-1, 1]) {
      const glass = trackMesh(new THREE.TorusGeometry(0.045, 0.008, 6, 16), rimM);
      glass.position.set(sx * 0.075, 0.21, 0.195);
      head.add(glass);
    }
  }

  if (hasHat) {
    if (role === "engineer" || role === "worker") {
      const dome = trackMesh(
        new THREE.SphereGeometry(0.225, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        hatM
      );
      dome.position.y = 0.25;
      head.add(dome);
      const brim = trackMesh(new THREE.CylinderGeometry(0.26, 0.26, 0.022, 16), hatM);
      brim.position.set(0, 0.25, 0.04);
      head.add(brim);
    } else if (role === "soldier") {
      const shako = trackMesh(new THREE.CylinderGeometry(0.19, 0.17, 0.22, 14), hatM);
      shako.position.y = 0.36;
      head.add(shako);
    } else {
      const visor = trackMesh(new THREE.SphereGeometry(0.22, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hatM);
      visor.position.y = 0.24;
      head.add(visor);
    }
  } else {
    const hair = trackMesh(
      new THREE.SphereGeometry(0.218, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hatM
    );
    hair.position.set(0, 0.23, -0.02);
    head.add(hair);
  }

  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.28, 0.48, 0);
    const arm = trackMesh(new THREE.CapsuleGeometry(0.062, 0.36, 4, 10), shirtM);
    arm.position.y = -0.22;
    const hand = trackMesh(new THREE.SphereGeometry(0.068, 10, 8), skinM);
    hand.position.y = -0.45;
    pivot.add(arm, hand);
    torso.add(pivot);
    return pivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.11, 0.02, 0);
    const leg = trackMesh(new THREE.CapsuleGeometry(0.075, 0.62, 4, 10), pantsM);
    leg.position.y = -0.4;
    const foot = trackMesh(new THREE.BoxGeometry(0.13, 0.1, 0.24), bootM);
    foot.position.set(0, -0.82, 0.05);
    pivot.add(leg, foot);
    hips.add(pivot);
    return pivot;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  if (opts.scale) root.scale.setScalar(opts.scale);

  const pose = (action: Character3DAction, phase: number, talkOpen = 0) => {
    const tau = Math.PI * 2 * phase;
    hips.position.y = 0.88;
    hips.rotation.set(0, 0, 0);
    torso.rotation.set(0, 0, 0);
    head.rotation.set(0, 0, 0);
    leftArm.rotation.set(0, 0, 0.1);
    rightArm.rotation.set(0, 0, -0.1);
    leftLeg.rotation.set(0, 0, 0);
    rightLeg.rotation.set(0, 0, 0);

    switch (action) {
      case "walk": {
        const stride = 0.55 * Math.sin(tau);
        const bob = 0.035 * Math.abs(Math.cos(tau));
        hips.position.y = 0.88 + bob;
        leftLeg.rotation.x = stride;
        rightLeg.rotation.x = -stride;
        leftArm.rotation.x = -stride * 0.85;
        rightArm.rotation.x = stride * 0.85;
        torso.rotation.x = 0.06;
        torso.rotation.z = 0.03 * Math.sin(tau);
        break;
      }
      case "talk": {
        const gesture = Math.sin(tau * 1.5);
        torso.rotation.y = 0.08 * Math.sin(tau * 0.75);
        head.rotation.x = -0.06 * Math.abs(Math.sin(tau * 2 + talkOpen));
        head.rotation.y = 0.1 * Math.sin(tau * 0.5);
        rightArm.rotation.set(-0.75 + 0.25 * gesture, 0.15, -0.22);
        leftArm.rotation.set(-0.35 - 0.15 * gesture, -0.1, 0.18);
        break;
      }
      case "point": {
        torso.rotation.y = -0.18;
        head.rotation.y = 0.15;
        rightArm.rotation.set(-1.38, -0.15, -0.2);
        leftArm.rotation.set(-0.15, 0, 0.15);
        break;
      }
      case "work": {
        const swing = 0.45 * Math.sin(tau * 2);
        torso.rotation.x = 0.24;
        rightArm.rotation.set(-1.1 + swing, 0, -0.2);
        leftArm.rotation.set(-0.9 - swing * 0.4, 0, 0.2);
        break;
      }
      case "wave": {
        rightArm.rotation.set(-2.5, 0, -0.35 + 0.32 * Math.sin(tau * 2.5));
        head.rotation.z = 0.08 * Math.sin(tau);
        break;
      }
      case "cheer": {
        const hop = Math.max(0, Math.sin(tau * 2)) * 0.14;
        hips.position.y = 0.88 + hop;
        leftArm.rotation.set(-2.65, 0, 0.25 + 0.15 * Math.sin(tau * 3));
        rightArm.rotation.set(-2.65, 0, -0.25 - 0.15 * Math.sin(tau * 3));
        break;
      }
      case "sit": {
        hips.position.y = 0.52;
        leftLeg.rotation.x = -1.42;
        rightLeg.rotation.x = -1.42;
        torso.rotation.x = -0.05;
        leftArm.rotation.x = -0.35;
        rightArm.rotation.x = -0.35;
        break;
      }
      default: {
        const breath = Math.sin(tau);
        torso.rotation.x = 0.015 * breath;
        head.rotation.y = 0.04 * Math.sin(tau * 0.5);
        leftArm.rotation.z = 0.08 + 0.02 * breath;
        rightArm.rotation.z = -0.08 - 0.02 * breath;
        break;
      }
    }
  };

  return { root, hips, torso, head, leftArm, rightArm, leftLeg, rightLeg, pose };
}
