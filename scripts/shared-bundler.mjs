import path from "node:path";
import { bundle } from "@remotion/bundler";

const ROOT = process.cwd();

export function parseCliArgs(argv = process.argv.slice(2)) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (!tok.startsWith("--")) continue;
    const eq = tok.indexOf("=");
    if (eq !== -1) {
      out[tok.slice(2, eq)] = tok.slice(eq + 1);
      continue;
    }
    const key = tok.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      out[key] = next;
      i++;
    } else {
      out[key] = "true";
    }
  }
  return out;
}

export function withStudioAliases(webpackConfig) {
  return {
    ...webpackConfig,
    resolve: {
      ...webpackConfig.resolve,
      alias: {
        ...(webpackConfig.resolve?.alias ?? {}),
        "@": path.join(ROOT, "src"),
        "@engine": path.join(ROOT, "src/engine"),
        "@assets": path.join(ROOT, "src/assets"),
        "@templates": path.join(ROOT, "src/templates"),
        "@projects": path.join(ROOT, "src/projects"),
      },
    },
  };
}

export async function bundleStudio() {
  return bundle({
    entryPoint: path.join(ROOT, "src/remotion/index.ts"),
    webpackOverride: withStudioAliases,
  });
}

export function getChromiumRenderOptions(glOverride) {
  const gl = glOverride ?? process.env.REMOTION_GL ?? "angle";
  return {
    gl,
    enableMultiProcessOnLinux: true,
  };
}
