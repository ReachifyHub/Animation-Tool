import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { parseCliArgs } from "./shared-bundler.mjs";

const args = parseCliArgs();
const projectArg = args.project ?? "starter";
const slug = projectArg === "starter-suspension-explainer" ? "starter" : projectArg;

const wordsPath = path.resolve(
  args.words ??
    (slug === "starter"
      ? "src/projects/_starter/words.json"
      : `src/projects/${slug}/words.json`)
);

const voicePath = path.resolve(
  args.voice ?? `public/projects/${slug}/voiceover.wav`
);
const musicPath = path.resolve(
  args.music ?? `public/projects/${slug}/music.wav`
);
const outFile = path.resolve(args.out ?? path.join("out", slug, "mix.wav"));

if (!fs.existsSync(voicePath)) {
  throw new Error(`Voiceover WAV not found: ${voicePath}`);
}
if (!fs.existsSync(wordsPath)) {
  throw new Error(`Words timestamp JSON not found: ${wordsPath}`);
}

const words = JSON.parse(fs.readFileSync(wordsPath, "utf8"));
if (!Array.isArray(words) || words.length === 0) {
  throw new Error(`words.json must contain a non-empty array: ${wordsPath}`);
}

const lastEnd = words[words.length - 1].end;
const totalDur = Math.max(lastEnd + 0.6, 2);

fs.mkdirSync(path.dirname(outFile), { recursive: true });

// Group words into speech regions (gap <= 0.35s merges into one speech window for smooth ducking)
const windows = [];
for (const w of words) {
  const s = Math.max(0, w.start - 0.12);
  const e = w.end + 0.22;
  const prev = windows[windows.length - 1];
  if (prev && s <= prev.end + 0.18) {
    prev.end = Math.max(prev.end, e);
  } else {
    windows.push({ start: s, end: e });
  }
}

const hasMusic = fs.existsSync(musicPath);
const sfxChime = path.resolve("public/assets/audio/sfx/chime.wav");
const sfxWhoosh = path.resolve("public/assets/audio/sfx/whoosh.wav");

const inputs = ["-i", voicePath];
if (hasMusic) inputs.push("-i", musicPath);

const sfxEntries = [];
if (fs.existsSync(sfxChime)) {
  inputs.push("-i", sfxChime);
  sfxEntries.push({ idx: inputs.length / 2 - 1, ms: 0, gain: 0.38 });
}
if (fs.existsSync(sfxWhoosh) && windows.length > 1) {
  inputs.push("-i", sfxWhoosh);
  const ms = Math.max(0, Math.round(windows[1].start * 1000));
  sfxEntries.push({ idx: inputs.length / 2 - 1, ms, gain: 0.32 });
}

const filterParts = [];
const mixStreams = [];

filterParts.push(`[0:a]aresample=48000,volume=1.0[voice]`);
mixStreams.push("[voice]");

if (hasMusic) {
  // Build speech ducking expression over windows
  const cond = windows
    .map((w) => `between(t,${w.start.toFixed(3)},${w.end.toFixed(3)})`)
    .join("+");
  const duckExpr = cond
    ? `if(gt(${cond},0),0.14,0.34)`
    : "0.34";
  filterParts.push(
    `[1:a]aresample=48000,atrim=0:${totalDur.toFixed(3)},volume='${duckExpr}':eval=frame,afade=t=in:d=0.3,afade=t=out:st=${Math.max(0, totalDur - 0.6).toFixed(3)}:d=0.6[music]`
  );
  mixStreams.push("[music]");
}

sfxEntries.forEach((s, i) => {
  filterParts.push(
    `[${s.idx}:a]aresample=48000,adelay=${s.ms}|${s.ms},volume=${s.gain}[sfx${i}]`
  );
  mixStreams.push(`[sfx${i}]`);
});

filterParts.push(
  `${mixStreams.join("")}amix=inputs=${mixStreams.length}:duration=longest:normalize=0,alimiter=limit=0.95[mix]`
);

execFileSync("ffmpeg", [
  "-y",
  ...inputs,
  "-filter_complex",
  filterParts.join(";"),
  "-map",
  "[mix]",
  "-c:a",
  "pcm_s16le",
  "-ar",
  "48000",
  "-ac",
  "2",
  outFile,
]);

const stats = execFileSync(
  "ffprobe",
  [
    "-v",
    "error",
    "-show_entries",
    "format=duration,bit_rate:stream=sample_rate,channels",
    "-of",
    "default=noprint_wrappers=1",
    outFile,
  ],
  { encoding: "utf8" }
);

console.log(`Mixed audio -> ${path.relative(process.cwd(), outFile)}`);
console.log(stats.trim());
