import fs from "node:fs";
import path from "node:path";
import { renderStill, selectComposition } from "@remotion/renderer";
import {
  bundleStudio,
  getChromiumRenderOptions,
  parseCliArgs,
} from "./shared-bundler.mjs";

const args = parseCliArgs();
const projectId = args.project ?? "starter-suspension-explainer";
const quality = args.quality ?? "standard";
const style = args.style;
const showCaptions = args.captions === "true";
const muteAudio = args.mute !== "false";
const scale = Number(args.scale ?? 0.5);
const outDir = path.resolve(
  args.out ?? path.join("out", projectId, "stills")
);

fs.mkdirSync(outDir, { recursive: true });

console.log(`Bundling Remotion studio for '${projectId}'...`);
const serveUrl = await bundleStudio();

const inputProps = {
  projectId,
  quality,
  ...(style ? { style } : {}),
  showCaptions,
  muteAudio,
};

const composition = await selectComposition({
  serveUrl,
  id: projectId,
  inputProps,
  chromiumOptions: getChromiumRenderOptions(args.gl),
});

let frames;
if (args.frames) {
  frames = args.frames
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n >= 0 && n < composition.durationInFrames);
} else {
  const maxF = Math.max(1, composition.durationInFrames - 1);
  const pct = [0.02, 0.18, 0.38, 0.58, 0.78, 0.94];
  frames = [...new Set(pct.map((p) => Math.round(p * maxF)))];
}

if (frames.length === 0) {
  throw new Error(`No valid frame indices resolved for '${projectId}'.`);
}

console.log(
  `Rendering ${frames.length} stills (scale=${scale}, quality=${quality}) -> ${outDir}`
);

for (const frame of frames) {
  const output = path.join(
    outDir,
    `frame_${String(frame).padStart(4, "0")}.png`
  );
  const errors = [];
  await renderStill({
    composition,
    serveUrl,
    frame,
    scale,
    output,
    imageFormat: "png",
    inputProps,
    chromiumOptions: getChromiumRenderOptions(args.gl),
    onBrowserLog: (log) => {
      if (log.type === "error") errors.push(log.text);
    },
  });
  console.log(`  rendered frame ${frame} -> ${path.relative(process.cwd(), output)}`);
  if (errors.length > 0) {
    console.warn(`  browser errors at frame ${frame}:`, errors.join(" | "));
  }
}

console.log("Done rendering stills.");
