import fs from "node:fs";
import path from "node:path";

const SAMPLE_RATE = 48000;
const ROOT = process.cwd();

function hashSeed(input) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function encodeStereoWav(left, right, sampleRate = SAMPLE_RATE) {
  const n = Math.min(left.length, right.length);
  const dataBytes = n * 4;
  const buf = Buffer.alloc(44 + dataBytes);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataBytes, 40);

  let offset = 44;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buf.writeInt16LE(Math.round(l * 32767), offset);
    buf.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }
  return buf;
}

function renderSfx(kind, durationSec = 0.75, seed = 1) {
  const n = Math.max(1200, Math.round(durationSec * SAMPLE_RATE));
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rng = createRng(hashSeed(`sfx-${kind}-${seed}`));

  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const u = i / n;
    const noise = rng() * 2 - 1;
    let sL = 0;
    let sR = 0;

    switch (kind) {
      case "footstep": {
        const env = Math.exp(-t * 28);
        const thud = Math.sin(2 * Math.PI * (95 - 50 * u) * t) * 0.75;
        const grit = noise * Math.exp(-t * 45) * 0.35;
        sL = (thud + grit) * env;
        sR = sL;
        break;
      }
      case "hammer": {
        const strike = Math.sin(2 * Math.PI * 160 * Math.exp(-t * 8) * t) * Math.exp(-t * 22);
        const ping = Math.sin(2 * Math.PI * 1420 * t) * Math.exp(-t * 14) * 0.35;
        sL = (strike + ping + noise * Math.exp(-t * 70) * 0.4) * 0.85;
        sR = sL;
        break;
      }
      case "snap": {
        const env = Math.exp(-t * 18);
        const whip = noise * Math.exp(-t * 42) * 0.9;
        const body = Math.sin(2 * Math.PI * 240 * Math.exp(-t * 16) * t) * env * 0.7;
        const twang = Math.sin(2 * Math.PI * 620 * t) * Math.exp(-t * 11) * 0.4;
        sL = whip + body + twang;
        sR = whip * 0.92 + body + twang * 1.05;
        break;
      }
      case "splash": {
        const env = Math.sin(Math.min(1, t / 0.04) * Math.PI * 0.5) * Math.exp(-t * 5.2);
        const low = Math.sin(2 * Math.PI * 110 * Math.exp(-t * 6) * t) * Math.exp(-t * 14);
        sL = (noise * 0.65 + low * 0.45) * env;
        sR = ((rng() * 2 - 1) * 0.65 + low * 0.45) * env;
        break;
      }
      case "whoosh": {
        const env = Math.sin(u * Math.PI) ** 1.6;
        const sweep = Math.sin(2 * Math.PI * (140 + 420 * u) * t) * 0.18;
        sL = (noise * 0.55 + sweep) * env;
        sR = ((rng() * 2 - 1) * 0.55 + sweep) * env;
        break;
      }
      case "creak": {
        const env = Math.sin(u * Math.PI);
        const fm = 210 + 45 * Math.sin(2 * Math.PI * 11 * t);
        const saw = ((t * fm) % 1) * 2 - 1;
        sL = saw * 0.38 * env;
        sR = saw * 0.36 * env;
        break;
      }
      case "hum": {
        const env = Math.min(1, t / 0.08) * Math.min(1, (durationSec - t) / 0.08);
        sL = (Math.sin(2 * Math.PI * 110 * t) * 0.45 + Math.sin(2 * Math.PI * 220 * t) * 0.2) * env;
        sR = sL;
        break;
      }
      case "alarm": {
        const env = Math.min(1, t / 0.02) * Math.min(1, (durationSec - t) / 0.05);
        const mod = (t * 4) % 1 < 0.5 ? 880 : 660;
        sL = Math.sin(2 * Math.PI * mod * t) * 0.45 * env;
        sR = sL;
        break;
      }
      case "chime": {
        const env = Math.exp(-t * 4.5);
        sL =
          (Math.sin(2 * Math.PI * 587.33 * t) * 0.5 +
            Math.sin(2 * Math.PI * 880 * t) * 0.3 +
            Math.sin(2 * Math.PI * 1174.66 * t) * 0.2) *
          env;
        sR = sL * 0.95;
        break;
      }
      case "drum": {
        const env = Math.exp(-t * 14);
        const f = 135 * Math.exp(-t * 18) + 48;
        sL = (Math.sin(2 * Math.PI * f * t) + noise * Math.exp(-t * 60) * 0.2) * env;
        sR = sL;
        break;
      }
      case "spark": {
        const env = Math.exp(-t * 16);
        const z = Math.sin(2 * Math.PI * (1200 + 800 * rng()) * t);
        sL = (z * 0.3 + noise * 0.65) * env;
        sR = (z * 0.3 + (rng() * 2 - 1) * 0.65) * env;
        break;
      }
      case "transition": {
        const env = Math.sin(u * Math.PI) ** 1.4;
        const tone = Math.sin(2 * Math.PI * (260 + 260 * u) * t) * 0.35;
        sL = (tone + noise * 0.3) * env;
        sR = sL;
        break;
      }
    }

    left[i] = Math.max(-0.98, Math.min(0.98, sL));
    right[i] = Math.max(-0.98, Math.min(0.98, sR));
  }
  return encodeStereoWav(left, right);
}

function renderMusicBed(mood, durationSec = 18, bpm = 112) {
  const n = Math.max(SAMPLE_RATE, Math.round(durationSec * SAMPLE_RATE));
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const beatSec = 60 / bpm;

  const chordsByMood = {
    march: [
      [130.81, 196.0, 261.63],
      [146.83, 220.0, 293.66],
      [164.81, 246.94, 329.63],
      [130.81, 196.0, 261.63],
    ],
    warm: [
      [174.61, 220.0, 261.63],
      [196.0, 246.94, 293.66],
      [130.81, 164.81, 196.0],
      [146.83, 174.61, 220.0],
    ],
    suspense: [
      [110.0, 164.81, 220.0],
      [103.83, 155.56, 207.65],
      [98.0, 146.83, 196.0],
      [110.0, 164.81, 220.0],
    ],
    explainer: [
      [130.81, 164.81, 196.0, 246.94],
      [146.83, 174.61, 220.0, 261.63],
      [164.81, 196.0, 246.94, 293.66],
      [130.81, 164.81, 196.0, 246.94],
    ],
    blueprint: [
      [146.83, 220.0, 293.66, 329.63],
      [130.81, 196.0, 261.63, 329.63],
      [110.0, 164.81, 220.0, 293.66],
      [130.81, 196.0, 261.63, 293.66],
    ],
  };

  const chords = chordsByMood[mood];
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const beatIdx = Math.floor(t / beatSec);
    const beatPos = (t % beatSec) / beatSec;
    const barIdx = Math.floor(beatIdx / 4) % chords.length;
    const chord = chords[barIdx];

    const fadeIn = Math.min(1, t / 0.5);
    const fadeOut = Math.min(1, (durationSec - t) / 0.75);
    const masterEnv = fadeIn * fadeOut;

    let pad = 0;
    for (let k = 0; k < chord.length; k++) {
      pad += Math.sin(2 * Math.PI * chord[k] * t) * (0.14 / chord.length);
    }

    const pulseFreq = chord[beatIdx % chord.length] * 2;
    const pulseEnv = Math.exp(-beatPos * (mood === "march" ? 9 : 6));
    const pulse = Math.sin(2 * Math.PI * pulseFreq * t) * 0.14 * pulseEnv;

    const subFreq = chord[0] * 0.5;
    const sub = Math.sin(2 * Math.PI * subFreq * t) * 0.16 * (0.6 + 0.4 * pulseEnv);

    const kick =
      beatIdx % 2 === 0 || mood === "march"
        ? Math.sin(2 * Math.PI * (90 * Math.exp(-beatPos * 10) + 45) * beatPos * beatSec) *
          Math.exp(-beatPos * 14) *
          (mood === "march" ? 0.25 : 0.12)
        : 0;

    const s = (pad + pulse + sub + kick) * masterEnv;
    left[i] = Math.max(-0.9, Math.min(0.9, s + pulse * 0.08));
    right[i] = Math.max(-0.9, Math.min(0.9, s - pulse * 0.08));
  }
  return encodeStereoWav(left, right);
}

function renderSpokenCadenceTest(words, totalDurationSec) {
  const lastEnd = words.length > 0 ? words[words.length - 1].end : 5;
  const dur = Math.max(totalDurationSec ?? lastEnd + 0.6, lastEnd + 0.25);
  const n = Math.round(dur * SAMPLE_RATE);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  for (let wIdx = 0; wIdx < words.length; wIdx++) {
    const w = words[wIdx];
    const s0 = Math.max(0, Math.floor(w.start * SAMPLE_RATE));
    const s1 = Math.min(n - 1, Math.floor(w.end * SAMPLE_RATE));
    const len = Math.max(1, s1 - s0);
    const baseFreq = 165 + ((wIdx * 17 + w.word.length * 9) % 70);

    for (let i = s0; i < s1; i++) {
      const u = (i - s0) / len;
      const t = i / SAMPLE_RATE;
      const env = Math.sin(u * Math.PI) ** 0.55;
      const f1 = Math.sin(2 * Math.PI * baseFreq * t) * 0.35;
      const f2 = Math.sin(2 * Math.PI * (baseFreq * 2.15) * t) * 0.18;
      const f3 = Math.sin(2 * Math.PI * (baseFreq * 3.4) * t) * 0.08;
      const val = (f1 + f2 + f3) * env * 0.65;
      left[i] = val;
      right[i] = val;
    }
  }
  return encodeStereoWav(left, right);
}

function writeFileEnsure(relPath, buf) {
  const full = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, buf);
}

const SFX_KINDS = [
  "footstep",
  "hammer",
  "snap",
  "splash",
  "whoosh",
  "creak",
  "hum",
  "alarm",
  "chime",
  "drum",
  "spark",
  "transition",
];

for (const kind of SFX_KINDS) {
  const dur = kind === "hum" || kind === "creak" ? 1.1 : 0.75;
  writeFileEnsure(`public/assets/audio/sfx/${kind}.wav`, renderSfx(kind, dur, 1));
}

const MUSIC_MOODS = ["march", "warm", "suspense", "explainer", "blueprint"];
for (const mood of MUSIC_MOODS) {
  writeFileEnsure(`public/assets/audio/music/${mood}.wav`, renderMusicBed(mood, 18, 112));
}

const starterWordsPath = path.join(ROOT, "src/projects/_starter/words.json");
const starterWords = JSON.parse(fs.readFileSync(starterWordsPath, "utf8"));
const lastEnd = starterWords[starterWords.length - 1].end;
const starterDur = lastEnd + 0.6;

writeFileEnsure(
  "public/projects/starter/voiceover.wav",
  renderSpokenCadenceTest(starterWords, starterDur)
);
writeFileEnsure(
  "public/projects/starter/music.wav",
  renderMusicBed("explainer", Math.ceil(starterDur + 0.5), 114)
);

console.log(
  `Generated ${SFX_KINDS.length} SFX WAVs, ${MUSIC_MOODS.length} music beds, and starter project voiceover/music (${starterDur.toFixed(2)}s).`
);
