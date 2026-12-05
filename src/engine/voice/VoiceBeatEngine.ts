import type {
  CaptionChunk,
  LightPresetId,
  ShotSpec,
  TransitionKind,
  VisualBeat,
  WordTimestamp,
} from "../core/types";

export interface RawWordLike {
  word?: string;
  w?: string;
  start?: number;
  s?: number;
  end?: number;
  e?: number;
  confidence?: number;
  speaker?: string;
}

export interface BeatBuilderOptions {
  /** Minimum silent gap in seconds that forces a beat split (default 0.28s) */
  pauseThresholdSec?: number;
  /** Ideal maximum beat duration in seconds before splitting at clause/word bounds (default 4.2s) */
  maxBeatDurationSec?: number;
  /** Minimum beat duration in seconds before merging short trailing fragments (default 1.3s) */
  minBeatDurationSec?: number;
  /** Frame lead before vocal onset for character reaction turns (default 2 frames, 0-3f calibrated) */
  reactionLeadFrames?: number;
}

const EMPHASIS_PATTERN =
  /(\d+%?|\b(never|always|every|huge|massive|fatal|critical|snap|broke|fell|boom|first|second|third|million|thousand|hundred|force|tension|compression|resonance|collapse|power|speed)\b|[!?]$)/i;

const ACTION_TAGS: Array<[RegExp, string]> = [
  [/\b(bridge|span|arch|truss|cable|tower|suspension|deck)\b/i, "structure"],
  [/\b(march|step|walk|run|stride|boot|cadence|rhythm)\b/i, "motion"],
  [/\b(snap|break|crack|fall|collapse|shake|vibrate|resonance)\b/i, "impact"],
  [/\b(force|load|weight|tension|compression|stress|gravity|vector)\b/i, "physics"],
  [/\b(water|river|wave|splash|stream|sea)\b/i, "water"],
  [/\b(city|town|street|building|house|factory|crane)\b/i, "environment"],
  [/\b(engine|gear|piston|turbine|motor|wheel|machine)\b/i, "mechanical"],
  [/\b(why|how|secret|imagine|what if|meanwhile|suddenly)\b/i, "reveal"],
];

/**
 * Strictly validates and normalizes supplied word timestamps.
 * Never invents or guesses missing timestamps.
 */
export function parseWordTimestamps(raw: unknown): WordTimestamp[] {
  const list: RawWordLike[] = Array.isArray(raw)
    ? (raw as RawWordLike[])
    : raw && typeof raw === "object" && Array.isArray((raw as { words?: unknown }).words)
      ? ((raw as { words: RawWordLike[] }).words)
      : (() => {
          throw new Error(
            "Invalid word timestamp JSON: expected an array or { words: [...] }"
          );
        })();

  if (list.length === 0) {
    throw new Error("Word timestamp array is empty; authoritative timing requires words.");
  }

  const parsed: WordTimestamp[] = [];
  let prevStart = -Infinity;

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const word = (item.word ?? item.w ?? "").trim();
    const start = item.start ?? item.s;
    const end = item.end ?? item.e;

    if (!word) {
      throw new Error(`Word timestamp entry #${i} has an empty 'word' string.`);
    }
    if (typeof start !== "number" || !Number.isFinite(start) || start < 0) {
      throw new Error(`Word '${word}' (#${i}) has invalid numeric 'start' timestamp.`);
    }
    if (typeof end !== "number" || !Number.isFinite(end) || end <= start) {
      throw new Error(
        `Word '${word}' (#${i}) has invalid 'end' (${String(end)}) <= 'start' (${start}).`
      );
    }
    if (start + 1e-4 < prevStart) {
      throw new Error(
        `Word '${word}' (#${i}) start (${start}s) is out of chronological order (< ${prevStart}s).`
      );
    }
    prevStart = start;

    parsed.push({
      word,
      start,
      end,
      confidence: item.confidence,
      speaker: item.speaker,
    });
  }

  return parsed;
}

function inferTags(words: readonly WordTimestamp[]): string[] {
  const text = words.map((w) => w.word).join(" ");
  const tags = new Set<string>();
  for (const [regex, tag] of ACTION_TAGS) {
    if (regex.test(text)) tags.add(tag);
  }
  return Array.from(tags);
}

function suggestTransition(
  words: readonly WordTimestamp[],
  pauseAfterSec: number,
  isSentenceEnd: boolean
): TransitionKind {
  const joined = words.map((w) => w.word).join(" ");
  if (/\b(snap|boom|crash|flash|suddenly|collapse|broke)\b/i.test(joined)) {
    return "flash";
  }
  if (pauseAfterSec >= 0.75) {
    return "crossfade";
  }
  if (isSentenceEnd && /\b(meanwhile|later|across|inside|next)\b/i.test(joined)) {
    return "wipe";
  }
  return "cut";
}

/**
 * Groups authoritative words into visual beats driven strictly by voice pauses,
 * punctuation, emphasis, and pacing constraints.
 */
export function buildVisualBeats(
  words: readonly WordTimestamp[],
  fps: number,
  opts: BeatBuilderOptions = {}
): VisualBeat[] {
  if (words.length === 0) return [];
  const pauseThresholdSec = opts.pauseThresholdSec ?? 0.28;
  const maxBeatDurationSec = opts.maxBeatDurationSec ?? 4.2;
  const minBeatDurationSec = opts.minBeatDurationSec ?? 1.25;
  const leadFrames = Math.max(0, Math.min(3, opts.reactionLeadFrames ?? 2));

  const chunks: WordTimestamp[][] = [];
  let current: WordTimestamp[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = i + 1 < words.length ? words[i + 1] : null;
    current.push(w);

    const chunkStart = current[0].start;
    const chunkDur = w.end - chunkStart;
    const gapAfter = next ? Math.max(0, next.start - w.end) : 0;
    const endsSentence = /[.!?]["']?$/.test(w.word);
    const endsClause = /[,;:]["']?$/.test(w.word);

    const shouldSplit =
      next === null ||
      (endsSentence && chunkDur >= minBeatDurationSec * 0.75) ||
      (gapAfter >= pauseThresholdSec && chunkDur >= minBeatDurationSec) ||
      (endsClause && chunkDur >= maxBeatDurationSec * 0.65) ||
      chunkDur >= maxBeatDurationSec;

    if (shouldSplit) {
      chunks.push(current);
      current = [];
    }
  }
  if (current.length > 0) chunks.push(current);

  // Merge tiny trailing fragment into preceding beat if total remains reasonable
  if (chunks.length >= 2) {
    const last = chunks[chunks.length - 1];
    const prev = chunks[chunks.length - 2];
    const lastDur = last[last.length - 1].end - last[0].start;
    const combinedDur = last[last.length - 1].end - prev[0].start;
    if (lastDur < 0.85 && combinedDur <= maxBeatDurationSec + 1.1) {
      prev.push(...last);
      chunks.pop();
    }
  }

  return chunks.map((chunkWords, idx) => {
    const start = chunkWords[0].start;
    const end = chunkWords[chunkWords.length - 1].end;
    const nextBeatStart =
      idx + 1 < chunks.length ? chunks[idx + 1][0].start : end;
    const pauseAfterSec = Math.max(0, nextBeatStart - end);
    const lastWord = chunkWords[chunkWords.length - 1].word;
    const isSentenceEnd = /[.!?]["']?$/.test(lastWord);
    const startFrame = Math.round(start * fps);
    const endFrame = Math.max(startFrame + 1, Math.round(end * fps));

    const emphasisWords = chunkWords
      .filter(
        (w) =>
          EMPHASIS_PATTERN.test(w.word) ||
          (w.word.length >= 4 && w.word === w.word.toUpperCase())
      )
      .map((w) => w.word);

    return {
      id: `beat-${idx + 1}`,
      index: idx,
      start,
      end,
      startFrame,
      endFrame,
      text: chunkWords.map((w) => w.word).join(" "),
      words: chunkWords,
      emphasisWords,
      pauseAfterSec,
      isSentenceEnd,
      suggestedTransition: suggestTransition(chunkWords, pauseAfterSec, isSentenceEnd),
      reactionLeadFrame: Math.max(0, startFrame - leadFrames),
      tags: inferTags(chunkWords),
    };
  });
}

export function findBeatAtFrame(
  beats: readonly VisualBeat[],
  frame: number
): VisualBeat | null {
  if (beats.length === 0) return null;
  for (let i = beats.length - 1; i >= 0; i--) {
    if (frame >= beats[i].startFrame) return beats[i];
  }
  return beats[0];
}

/**
 * Converts visual beats into continuous ShotSpecs covering [0 .. totalFrames].
 */
export function beatsToShots(
  beats: readonly VisualBeat[],
  totalFrames: number,
  opts: {
    defaultLight?: LightPresetId;
    cameraPresets?: readonly string[];
  } = {}
): ShotSpec[] {
  if (beats.length === 0) {
    return [
      {
        id: 1,
        label: "Establishing Shot",
        startFrame: 0,
        endFrame: Math.max(1, totalFrames),
        light: opts.defaultLight ?? "day",
        transitionIn: "cut",
      },
    ];
  }

  const presets = opts.cameraPresets ?? [
    "establishing-wide",
    "hero-three-quarter",
    "low-angle-dramatic",
    "detail-close-up",
    "over-the-shoulder",
    "top-down-schematic",
  ];

  return beats.map((beat, idx) => {
    const startFrame = idx === 0 ? 0 : beat.startFrame;
    const endFrame =
      idx === beats.length - 1
        ? Math.max(startFrame + 1, totalFrames)
        : Math.max(startFrame + 1, beats[idx + 1].startFrame);

    return {
      id: idx + 1,
      label: `Beat ${idx + 1}: ${beat.text.slice(0, 38)}${beat.text.length > 38 ? "…" : ""}`,
      startFrame,
      endFrame,
      light: opts.defaultLight ?? "day",
      transitionIn: idx === 0 ? "cut" : beat.suggestedTransition,
      transitionFrames:
        beat.suggestedTransition === "flash"
          ? 4
          : beat.suggestedTransition === "crossfade"
            ? 12
            : beat.suggestedTransition === "wipe"
              ? 10
              : 1,
      cameraPreset: presets[idx % presets.length],
      beatIds: [beat.id],
      tags: beat.tags,
    };
  });
}

/**
 * Groups words into crisp subtitle/caption chunks with frame bounds.
 */
export function buildCaptionChunks(
  words: readonly WordTimestamp[],
  fps: number,
  maxWordsPerChunk = 6
): CaptionChunk[] {
  const chunks: CaptionChunk[] = [];
  let buf: WordTimestamp[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    buf.push(w);
    const next = i + 1 < words.length ? words[i + 1] : null;
    const gap = next ? next.start - w.end : 0;
    const punct = /[.!?,;:]["']?$/.test(w.word);

    if (next === null || buf.length >= maxWordsPerChunk || punct || gap > 0.35) {
      const startFrame = Math.round(buf[0].start * fps);
      const endFrame = Math.max(
        startFrame + 1,
        Math.round((next && gap < 0.25 ? next.start : buf[buf.length - 1].end) * fps)
      );
      chunks.push({
        id: `cap-${chunks.length + 1}`,
        startFrame,
        endFrame,
        text: buf.map((x) => x.word).join(" "),
        words: buf,
      });
      buf = [];
    }
  }
  return chunks;
}

export function findCaptionAtFrame(
  chunks: readonly CaptionChunk[],
  frame: number
): CaptionChunk | null {
  for (const c of chunks) {
    if (frame >= c.startFrame && frame <= c.endFrame) return c;
  }
  return null;
}
