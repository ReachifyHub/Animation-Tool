import React, { useMemo } from "react";
import { SceneComposition, type PostOverrides } from "@engine/core/SceneComposition";
import type { ProjectDefinition, QualityMode, StylePresetId } from "@engine/core/types";
import { parseWordTimestamps } from "@engine/voice/VoiceBeatEngine";
import { PROJECTS } from "@projects/registry";
import starterWordsRaw from "@projects/_starter/words.json";
import { SCENARIO_TEMPLATES } from "@templates/index";

const STARTER_WORDS = parseWordTimestamps(starterWordsRaw);

export const TEMPLATE_PREVIEW_PROJECTS: ProjectDefinition[] = SCENARIO_TEMPLATES.map((tpl) =>
  tpl.build({
    id: `template-${tpl.id}`,
    title: `${tpl.name} (Template Preview)`,
    description: tpl.summary,
    words: STARTER_WORDS,
    voiceoverSrc: "/projects/starter/voiceover.wav",
    musicSrc: "/projects/starter/music.wav",
    fps: 30,
    width: 1080,
    height: 1920,
    style: tpl.recommendedStyle,
    light: tpl.recommendedLight,
  })
);

export const ALL_COMPOSITIONS: ProjectDefinition[] = [
  ...PROJECTS,
  ...TEMPLATE_PREVIEW_PROJECTS,
];

export const resolveCompositionProject = (projectId?: string): ProjectDefinition =>
  ALL_COMPOSITIONS.find((p) => p.id === projectId) ?? ALL_COMPOSITIONS[0];

export interface ProjectCompositionProps {
  projectId: string;
  quality?: QualityMode;
  style?: StylePresetId;
  showCaptions?: boolean;
  muteAudio?: boolean;
  debugInk?: number;
  post?: PostOverrides;
}

/**
 * Serializable Remotion entry component: passes only primitive/JSON props across
 * the bundler/renderer boundary and resolves `ProjectDefinition` (with scene factories) locally.
 */
export const ProjectComposition: React.FC<ProjectCompositionProps> = ({
  projectId,
  quality = "standard",
  style,
  showCaptions = false,
  muteAudio = false,
  debugInk = 0,
  post,
}) => {
  const project = useMemo(() => resolveCompositionProject(projectId), [projectId]);

  return (
    <SceneComposition
      project={project}
      quality={quality}
      style={style}
      showCaptions={showCaptions}
      muteAudio={muteAudio}
      debugInk={debugInk}
      postOverrides={post}
    />
  );
};
