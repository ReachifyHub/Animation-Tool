import type { ShotSpec, TransitionKind } from "../core/types";

export interface TransitionState {
  kind: TransitionKind;
  /** 0..1 progress of entering the active shot (1 = settled) */
  enterProgress: number;
  /** Opacity overlay for white flash transitions (0..1) */
  flashOpacity: number;
  /** Normalized wipe position 0..1 (1 = fully revealed) */
  wipeReveal: number;
  /** Iris reveal radius percentage (100 = fully open) */
  irisRadiusPct: number;
  /** Additional blur pulse strength for blur-pulse transitions */
  blurPulseCoC: number;
  /** Active crossfade overlap if dual-canvas crossfade is enabled */
  crossfade: {
    active: boolean;
    prevShotId: number | null;
    prevAlpha: number;
    currAlpha: number;
  };
}

export const findShotAtFrame = (
  shots: readonly ShotSpec[],
  frame: number
): { shot: ShotSpec; prevShot: ShotSpec | null; index: number } => {
  if (shots.length === 0) {
    const fallback: ShotSpec = {
      id: 1,
      label: "Default Shot",
      startFrame: 0,
      endFrame: Number.MAX_SAFE_INTEGER,
      light: "day",
    };
    return { shot: fallback, prevShot: null, index: 0 };
  }
  let idx = 0;
  for (let i = 0; i < shots.length; i++) {
    if (frame >= shots[i].startFrame) idx = i;
    else break;
  }
  return {
    shot: shots[idx],
    prevShot: idx > 0 ? shots[idx - 1] : null,
    index: idx,
  };
};

export const computeTransitionState = (
  shot: ShotSpec,
  prevShot: ShotSpec | null,
  frame: number
): TransitionState => {
  const kind: TransitionKind = shot.transitionIn ?? "cut";
  const dur = Math.max(1, shot.transitionFrames ?? (kind === "flash" ? 4 : kind === "cut" ? 1 : 12));
  const local = frame - shot.startFrame;
  const t = Math.max(0, Math.min(1, local / dur));
  const smooth = t * t * (3 - 2 * t);

  let flashOpacity = 0;
  if (kind === "flash" && local >= 0 && local < Math.max(4, dur)) {
    const k = local / Math.max(4, dur);
    flashOpacity = Math.max(0, 1 - k * 0.85) * (local === 0 ? 1 : 1 - k * 0.25);
  }
  if (shot.flashFrames && shot.flashFrames > 0 && local >= 0 && local < shot.flashFrames) {
    const k = local / shot.flashFrames;
    flashOpacity = Math.max(flashOpacity, 1 - k * 0.85);
  }

  const crossfadeActive =
    kind === "crossfade" && prevShot !== null && local >= 0 && local < dur;

  return {
    kind,
    enterProgress: smooth,
    flashOpacity,
    wipeReveal: kind === "wipe" ? smooth : 1,
    irisRadiusPct: kind === "iris" ? 8 + 135 * smooth : 150,
    blurPulseCoC: kind === "blur-pulse" && local < dur ? Math.sin(t * Math.PI) * 14 : 0,
    crossfade: {
      active: crossfadeActive,
      prevShotId: crossfadeActive && prevShot ? prevShot.id : null,
      prevAlpha: crossfadeActive ? 1 - smooth : 0,
      currAlpha: 1,
    },
  };
};
