import React from "react";
import { Composition, Folder } from "remotion";
import { PROJECTS } from "@projects/registry";
import {
  ProjectComposition,
  TEMPLATE_PREVIEW_PROJECTS,
} from "./ProjectComposition";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Projects">
        {PROJECTS.map((project) => (
          <Composition
            key={project.id}
            id={project.id}
            component={ProjectComposition as unknown as React.FC<Record<string, unknown>>}
            durationInFrames={project.durationInFrames}
            fps={project.fps}
            width={project.width}
            height={project.height}
            defaultProps={{
              projectId: project.id,
              quality: "standard",
              style: project.defaultStyle,
              showCaptions: false,
              muteAudio: false,
            }}
          />
        ))}
      </Folder>

      <Folder name="Templates">
        {TEMPLATE_PREVIEW_PROJECTS.map((tplProject) => (
          <Composition
            key={tplProject.id}
            id={tplProject.id}
            component={ProjectComposition as unknown as React.FC<Record<string, unknown>>}
            durationInFrames={tplProject.durationInFrames}
            fps={tplProject.fps}
            width={tplProject.width}
            height={tplProject.height}
            defaultProps={{
              projectId: tplProject.id,
              quality: "standard",
              style: tplProject.defaultStyle,
              showCaptions: true,
              muteAudio: false,
            }}
          />
        ))}
      </Folder>
    </>
  );
};
