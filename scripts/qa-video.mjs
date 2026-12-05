import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { parseCliArgs } from "./shared-bundler.mjs";

const args = parseCliArgs();
const projectArg = args.project ?? "starter";
const slug = projectArg === "starter-suspension-explainer" ? "starter" : projectArg;

const issues = [];
const passes = [];

const recordPass = (msg) => passes.push(msg);
const recordIssue = (severity, msg) => issues.push({ severity, msg });

function runFfmpegCapture(ffArgs) {
  const res = spawnSync("ffmpeg", ffArgs, { encoding: "utf8" });
  return `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
}

function walkFiles(dir, extList) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, extList));
    else if (extList.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

// 1. Check zero reference frame/sheet leaks in src/ or public/
const srcFiles = walkFiles("src", [".ts", ".tsx", ".json"]);
for (const file of srcFiles) {
  const content = fs.readFileSync(file, "utf8");
  if (
    !file.endsWith("AssetManifest.ts") &&
    (content.includes("references/frames") || content.includes("references/sheets"))
  ) {
    recordIssue("error", `Reference asset leak in ${file}`);
  }
  // Check local /assets/ or /projects/ references resolve in public/
  const matches = content.match(/["'](\/(?:assets|projects)\/[^"']+\.(?:wav|mp3|ogg|png|jpg|glb|gltf))["']/g);
  if (matches) {
    for (const m of matches) {
      const rel = m.slice(2, -1); // strip quotes and leading /
      const pubPath = path.join("public", rel);
      if (!fs.existsSync(pubPath)) {
        recordIssue("error", `Missing public asset '${pubPath}' referenced in ${file}`);
      }
    }
  }
}
recordPass("Checked src/ for missing public assets and forbidden reference leaks.");

// 2. Validate words.json & voiceover WAV alignment if present
const wordsPath =
  args.words ??
  (slug === "starter"
    ? "src/projects/_starter/words.json"
    : `src/projects/${slug}/words.json`);
const voicePath = args.voice ?? `public/projects/${slug}/voiceover.wav`;

if (fs.existsSync(wordsPath)) {
  const words = JSON.parse(fs.readFileSync(wordsPath, "utf8"));
  if (!Array.isArray(words) || words.length === 0) {
    recordIssue("error", `Empty or invalid words array in ${wordsPath}`);
  } else {
    let prevStart = -1;
    let bad = 0;
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (
        typeof w.word !== "string" ||
        typeof w.start !== "number" ||
        typeof w.end !== "number" ||
        w.end <= w.start ||
        w.start < prevStart - 0.02
      ) {
        bad++;
      }
      prevStart = w.start;
    }
    if (bad > 0) {
      recordIssue("error", `${bad} invalid/non-monotonic timestamps in ${wordsPath}`);
    } else {
      const lastEnd = words[words.length - 1].end;
      recordPass(`Validated ${words.length} word timestamps (end=${lastEnd.toFixed(2)}s).`);
      if (fs.existsSync(voicePath)) {
        const durOut = execFileSync(
          "ffprobe",
          ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", voicePath],
          { encoding: "utf8" }
        ).trim();
        const wavDur = Number(durOut);
        if (!Number.isFinite(wavDur) || wavDur < lastEnd - 0.05) {
          recordIssue(
            "error",
            `Voiceover WAV duration (${wavDur.toFixed(2)}s) is shorter than last word end (${lastEnd.toFixed(2)}s)`
          );
        } else {
          recordPass(`Voiceover WAV duration (${wavDur.toFixed(2)}s) covers narration.`);
        }
      }
    }
  }
}

// 3. Check rendered stills for blank/white/black frames
const stillsDir = args.stills ? path.resolve(args.stills) : null;
if (stillsDir && fs.existsSync(stillsDir)) {
  const pngs = fs
    .readdirSync(stillsDir)
    .filter((f) => f.toLowerCase().endsWith(".png"))
    .sort();
  if (pngs.length === 0) {
    recordIssue("warning", `No PNG stills found in ${stillsDir}`);
  }
  for (const png of pngs) {
    const p = path.join(stillsDir, png);
    const out = runFfmpegCapture([
      "-v",
      "info",
      "-i",
      p,
      "-vf",
      "signalstats,metadata=mode=print:file=-",
      "-f",
      "null",
      "-",
    ]);
    const yavg = Number((out.match(/lavfi\.signalstats\.YAVG=([0-9.]+)/) ?? [])[1]);
    const ymin = Number((out.match(/lavfi\.signalstats\.YMIN=([0-9.]+)/) ?? [])[1]);
    const ymax = Number((out.match(/lavfi\.signalstats\.YMAX=([0-9.]+)/) ?? [])[1]);
    const spread = ymax - ymin;
    if (Number.isFinite(yavg) && Number.isFinite(spread)) {
      if (yavg > 248 && spread < 12) {
        recordIssue("error", `Blank/overexposed white still detected: ${png} (YAVG=${yavg.toFixed(1)}, spread=${spread})`);
      } else if (yavg < 4 && spread < 8) {
        recordIssue("error", `Blank black still detected: ${png} (YAVG=${yavg.toFixed(1)}, spread=${spread})`);
      } else if (spread < 4) {
        recordIssue("error", `Uniform flat still detected: ${png} (spread=${spread})`);
      }
    }
  }
  recordPass(`Inspected ${pngs.length} PNG stills via signalstats.`);
}

// 4. Check rendered video streams, dimensions, duration, and blank frames
const videoPath = args.video ? path.resolve(args.video) : null;
if (videoPath) {
  if (!fs.existsSync(videoPath)) {
    recordIssue("error", `Video file not found: ${videoPath}`);
  } else {
    const probeJson = execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_format",
        "-show_streams",
        "-of",
        "json",
        videoPath,
      ],
      { encoding: "utf8" }
    );
    const probe = JSON.parse(probeJson);
    const vStream = probe.streams.find((s) => s.codec_type === "video");
    const aStream = probe.streams.find((s) => s.codec_type === "audio");
    const dur = Number(probe.format?.duration ?? 0);

    if (!vStream) {
      recordIssue("error", `No video stream found in ${videoPath}`);
    } else {
      recordPass(
        `Video stream: ${vStream.width}x${vStream.height} @ ${vStream.r_frame_rate} (${vStream.pix_fmt}), duration=${dur.toFixed(2)}s`
      );
      if (dur <= 0.1) recordIssue("error", `Video duration too short (${dur}s)`);
      if (vStream.pix_fmt !== "yuv420p" && vStream.pix_fmt !== "yuvj420p") {
        recordIssue("warning", `Unexpected pixel format: ${vStream.pix_fmt}`);
      }
    }
    if (!aStream) {
      recordIssue("warning", `No audio stream found in ${videoPath}`);
    } else {
      recordPass(
        `Audio stream: ${aStream.codec_name}, ${aStream.sample_rate}Hz, ${aStream.channels}ch`
      );
    }

    // Blackdetect over rendered MP4
    const bd = runFfmpegCapture([
      "-i",
      videoPath,
      "-vf",
      "blackdetect=d=0.1:pix_th=0.10",
      "-f",
      "null",
      "-",
    ]);
    if (bd.includes("black_start")) {
      recordIssue("warning", `Black frames detected in ${videoPath}`);
    }
  }
}

console.log("\n=== QA REPORT ===");
passes.forEach((p) => console.log(`  [PASS] ${p}`));
issues.forEach((i) => console.log(`  [${i.severity.toUpperCase()}] ${i.msg}`));

const errorCount = issues.filter((i) => i.severity === "error").length;
if (errorCount > 0) {
  console.error(`\nQA failed with ${errorCount} error(s).`);
  process.exit(1);
}
console.log("\nQA passed.");
