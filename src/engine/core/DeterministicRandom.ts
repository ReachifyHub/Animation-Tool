/**
 * Deterministic PRNG utilities. Never uses Math.random(), Date.now(), or performance.now().
 * All frame animations, texture painting, and procedural scatter must derive from explicit seeds.
 */

export const createRng = (seed: number): (() => number) => {
  let s = (Math.abs(Math.floor(seed)) * 9301 + 49297) % 233280 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

export const hashSeed = (input: string): number => {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
};

/** Deterministic fractional hash in [0, 1) matching legacy bridge hh() behavior */
export const hashFloat = (index: number, salt = 0): number => {
  const v = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export const pick = <T,>(r: () => number, items: readonly T[]): T =>
  items[Math.floor(r() * items.length) % items.length];

export const randRange = (r: () => number, min: number, max: number): number =>
  min + (max - min) * r();
