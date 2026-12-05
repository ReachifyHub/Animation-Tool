import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { parseCliArgs } from "./shared-bundler.mjs";

const args = parseCliArgs();
const projectId = args.project ?? "starter-suspension-explainer";
const stillsDir = path.resolve(
  args.dir ?? path.join("out", projectId, "stills")
);
const outFile = path.resolve(
  args.out ?? path.join("out", projectId, "sheet.png")
);
const cols = Math.max(1, Number(args.cols ?? 4));

if (!fs.existsSync(stillsDir)) {
  throw new Error(`Stills directory not found: ${stillsDir}`);
}

const files = fs
  .readdirSync(stillsDir)
  .filter((f) => f.toLowerCase().endsWith(".png"))
  .sort();

if (files.length === 0) {
  throw new Error(`No PNG stills found in ${stillsDir}`);
}

const rows = Math.ceil(files.length / cols);
fs.mkdirSync(path.dirname(outFile), { recursive: true });

// Build labeled tiles using ffmpeg concat + drawbox/tile
const ffmpegArgs = ["-y"];
const filterParts = [];

files.forEach((file, idx) => {
  ffmpegArgs.push("-i", path.join(stillsDir, file));
  const label = path.basename(file, ".png");
  filterParts.push(
    `[${idx}:v]scale=360:-1,drawbox=x=0:y=0:w=iw:h=26:color=black@0.72:t=fill,drawtext=text='${label}':x=8:y=6:fontsize=15:fontcolor=white[v${idx}]`
  );
});

const streamRefs = files.map((_, i) => `[v${i}]`).join("");
const filterComplex =
  filterParts.join(";") +
  `;${streamRefs}concat=n=${files.length}:v=1:a=0,tile=${cols}x${rows}:padding=6:color=0x0f172a[sheet]`;

if (files.length === 1) {
  execFileSync("ffmpeg", [
    "-y",
    "-i",
    path.join(stillsDir, files[0]),
    "-vf",
    "scale=540:-1",
    outFile,
  ]);
} else {
  execFileSync("ffmpeg", [
    ...ffmpegArgs,
    "-filter_complex",
    filterComplex,
    "-map",
    "[sheet]",
    "-frames:v",
    "1",
    outFile,
  ]);
}

console.log(
  `Contact sheet (${files.length} frames, ${cols}x${rows}) -> ${path.relative(process.cwd(), outFile)}`
);
