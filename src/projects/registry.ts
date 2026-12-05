import type { ProjectDefinition } from "@engine/core/types";
import { starterProject } from "./_starter";
import { bridgeProject } from "./bridge";

export const PROJECTS: ProjectDefinition[] = [starterProject, bridgeProject];

export const getProjectById = (id?: string): ProjectDefinition =>
  PROJECTS.find((p) => p.id === id) ?? PROJECTS[0];
