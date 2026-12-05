import fs from "node:fs";
import path from "node:path";
import { renderMedia, selectComposition } from "@remotion/renderer";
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
const muteAudio = args.mute === "true";
const outFile = path.resolve(
  args.out ?? path.join("out", projectId, "render.mp4")
);

fs.mkdirSync(path.dirname(outFile), { recursive: true });

let frameRange;
if (args.frames) {
  const parts = args.frames.split("-").map((s) => Number(s.trim()));
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
    frameRange = [parts[0], parts[1]];
  } else {
    throw new Error(`Invalid --frames range '${args.frames}'. Use start-end, e.g. 0-90.`);
  }
}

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

const scale = args.scale ? Number(args.scale) : undefined;
const concurrency = args.concurrency ? Number(args.concurrency) : 1;
const consoleErrors = [];
let lastLoggedPct = -1;
console.log(
  `Rendering MP4 (${frameRange ? `frames ${frameRange[0]}-${frameRange[1]}` : `all ${composition.durationInFrames} frames`}, quality=${quality}, concurrency=${concurrency}${scale ? `, scale=${scale}` : ""}) -> ${outFile}`
);

await renderMedia({
  composition,
  serveUrl,
  codec: "h264",
  pixelFormat: "yuv420p",
  outputLocation: outFile,
  inputProps,
  frameRange,
  concurrency,
  ...(scale ? { scale } : {}),
  chromiumOptions: getChromiumRenderOptions(args.gl),
  onProgress: ({ progress, renderedFrames, encodedFrames, stitchStage }) => {
    const pct = Math.round(progress * 100);
    if (pct >= lastLoggedPct + 20 || pct === 100) {
      lastLoggedPct = pct;
      console.log(`  ${pct}% (rendered=${renderedFrames}, encoded=${encodedFrames}, stage=${stitchStage})`);
    }
  },
  onBrowserLog: (log) => {
    if (log.type === "error") consoleErrors.push(log.text);
  },
});

console.log(`\nRendered MP4 -> ${path.relative(process.cwd(), outFile)}`);
if (consoleErrors.length > 0) {
  console.warn(`Browser console errors during render (${consoleErrors.length}):`);
  consoleErrors.slice(0, 10).forEach((e) => console.warn(`  - ${e}`));
}
