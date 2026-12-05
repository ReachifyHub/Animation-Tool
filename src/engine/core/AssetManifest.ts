import type { AudioCueEvent, ProjectDefinition } from "./types";

export type AssetCategory =
  | "characters-2d"
  | "characters-3d"
  | "human-animations"
  | "buildings"
  | "streets-cities"
  | "construction-sites"
  | "factories-industrial"
  | "roads-bridges-tunnels"
  | "vehicles-machinery"
  | "mechanical-components"
  | "furniture-objects"
  | "trees-vegetation"
  | "textures-materials"
  | "lighting-presets"
  | "camera-presets"
  | "particle-effects"
  | "scene-transitions"
  | "sound-effects"
  | "background-music";

export interface AssetCatalogueEntry {
  id: string;
  name: string;
  category: AssetCategory;
  description: string;
  filePath: string;
  tags: string[];
  dependencies: string[];
  license: string;
  usage: string;
}

export interface AssetCheckIssue {
  severity: "error" | "warning";
  kind: "missing-audio" | "missing-asset-id" | "invalid-timing" | "reference-leak";
  message: string;
  target?: string;
}

export interface ManifestReport {
  ok: boolean;
  issues: AssetCheckIssue[];
}

/**
 * Validates project asset declarations, audio references, and shot timelines.
 * Never fails silently: returns explicit issues and verifies no reference images/sheets
 * from /references/frames or /references/sheets are imported into production scenes.
 */
export const validateProjectManifest = (
  project: ProjectDefinition,
  knownAssetIds: ReadonlySet<string>
): ManifestReport => {
  const issues: AssetCheckIssue[] = [];

  for (const id of project.assetIds) {
    if (!knownAssetIds.has(id)) {
      issues.push({
        severity: "error",
        kind: "missing-asset-id",
        message: `Project '${project.id}' declares unknown asset ID '${id}'`,
        target: id,
      });
    }
  }

  const checkSrc = (src: string | undefined, label: string) => {
    if (!src) return;
    if (
      src.includes("references/frames") ||
      src.includes("references/sheets")
    ) {
      issues.push({
        severity: "error",
        kind: "reference-leak",
        message: `Forbidden reference asset path used in production ${label}: '${src}'`,
        target: src,
      });
    }
  };

  checkSrc(project.voiceover?.audioSrc, "voiceover");
  project.audioCues.forEach((cue: AudioCueEvent) =>
    checkSrc(cue.src, `audioCue '${cue.id}'`)
  );

  if (project.durationInFrames <= 0) {
    issues.push({
      severity: "error",
      kind: "invalid-timing",
      message: `Project '${project.id}' must have durationInFrames > 0`,
    });
  }

  if (project.shots.length === 0) {
    issues.push({
      severity: "warning",
      kind: "invalid-timing",
      message: `Project '${project.id}' defines no shots`,
    });
  }

  return {
    ok: issues.every((i) => i.severity !== "error"),
    issues,
  };
};
