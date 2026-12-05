import type { AudioCueEvent, VisualBeat, WordTimestamp } from "../core/types";
import type { SfxKind } from "./WavSynth";

/**
 * Computes automated speech ducking gain for a background music track at a given frame.
 * Drops volume smoothly during spoken words and swells during gaps/pauses.
 */
export function duckVolumeAtFrame(
  frame: number,
  fps: number,
  words: readonly WordTimestamp[],
  baseVolume = 0.35,
  duckedVolume = 0.14
): number {
  if (words.length === 0) return baseVolume;
  const t = frame / fps;
  const attack = 0.14;
  const release = 0.25;

  let speechPresence = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (t >= w.start && t <= w.end) {
      speechPresence = 1;
      break;
    }
    if (t >= w.start - attack && t < w.start) {
      speechPresence = Math.max(speechPresence, (t - (w.start - attack)) / attack);
    } else if (t > w.end && t <= w.end + release) {
      speechPresence = Math.max(speechPresence, 1 - (t - w.end) / release);
    }
  }
  return baseVolume + (duckedVolume - baseVolume) * Math.max(0, Math.min(1, speechPresence));
}

const SFX_PUBLIC_PATH: Record<SfxKind, string> = {
  footstep: "/assets/audio/sfx/footstep.wav",
  hammer: "/assets/audio/sfx/hammer.wav",
  snap: "/assets/audio/sfx/snap.wav",
  splash: "/assets/audio/sfx/splash.wav",
  whoosh: "/assets/audio/sfx/whoosh.wav",
  creak: "/assets/audio/sfx/creak.wav",
  hum: "/assets/audio/sfx/hum.wav",
  alarm: "/assets/audio/sfx/alarm.wav",
  chime: "/assets/audio/sfx/chime.wav",
  drum: "/assets/audio/sfx/drum.wav",
  spark: "/assets/audio/sfx/spark.wav",
  transition: "/assets/audio/sfx/transition.wav",
};

export function inferSfxForBeat(beat: VisualBeat): SfxKind | null {
  if (beat.tags.includes("impact")) return "snap";
  if (beat.tags.includes("water")) return "splash";
  if (beat.tags.includes("mechanical")) return "hum";
  if (beat.tags.includes("motion")) return "footstep";
  if (beat.tags.includes("reveal")) return "chime";
  if (beat.suggestedTransition === "wipe" || beat.suggestedTransition === "crossfade") {
    return "whoosh";
  }
  return null;
}

export function buildCueSheetFromBeats(
  beats: readonly VisualBeat[],
  options: {
    musicSrc?: string;
    musicVolume?: number;
    totalFrames: number;
    includeTransitionWhooshes?: boolean;
  }
): AudioCueEvent[] {
  const cues: AudioCueEvent[] = [];

  if (options.musicSrc) {
    cues.push({
      id: "music-bed",
      frame: 0,
      durationFrames: options.totalFrames,
      src: options.musicSrc,
      volume: options.musicVolume ?? 0.34,
      loop: true,
      kind: "music",
      label: "Background Music Bed",
    });
  }

  for (let i = 0; i < beats.length; i++) {
    const beat = beats[i];
    const sfx = inferSfxForBeat(beat);
    if (sfx) {
      cues.push({
        id: `sfx-beat-${i + 1}`,
        frame: Math.max(0, beat.startFrame),
        durationFrames: 30,
        src: SFX_PUBLIC_PATH[sfx],
        volume: sfx === "snap" ? 0.8 : 0.45,
        kind: "sfx",
        label: `${sfx} (${beat.id})`,
      });
    } else if (options.includeTransitionWhooshes && i > 0) {
      cues.push({
        id: `sfx-whoosh-${i + 1}`,
        frame: Math.max(0, beat.startFrame - 2),
        durationFrames: 20,
        src: SFX_PUBLIC_PATH.transition,
        volume: 0.3,
        kind: "sfx",
        label: `transition (${beat.id})`,
      });
    }
  }

  return cues;
}
