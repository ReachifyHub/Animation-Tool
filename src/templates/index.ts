export * from "./scenarios/engineering-explainer";
export * from "./scenarios/mechanical-product";
export * from "./scenarios/infrastructure";
export * from "./scenarios/historical-reconstruction";
export * from "./scenarios/scientific-visualization";
export * from "./scenarios/what-if-scenario";
export * from "./scenarios/cinematic-storytelling";

import type { ProjectDefinition } from "@engine/core/types";
import type { TemplateProjectInput } from "./scenarios/engineering-explainer";
import { createEngineeringExplainerProject } from "./scenarios/engineering-explainer";
import { createMechanicalProductProject } from "./scenarios/mechanical-product";
import { createInfrastructureProject } from "./scenarios/infrastructure";
import { createHistoricalReconstructionProject } from "./scenarios/historical-reconstruction";
import { createScientificVisualizationProject } from "./scenarios/scientific-visualization";
import { createWhatIfScenarioProject } from "./scenarios/what-if-scenario";
import { createCinematicStorytellingProject } from "./scenarios/cinematic-storytelling";

export interface ScenarioTemplateInfo {
  id: ProjectDefinition["templateCategory"];
  name: string;
  summary: string;
  recommendedStyle: ProjectDefinition["defaultStyle"];
  recommendedLight: ProjectDefinition["defaultLight"];
  build: (input: TemplateProjectInput) => ProjectDefinition;
}

export const SCENARIO_TEMPLATES: ScenarioTemplateInfo[] = [
  {
    id: "engineering-explainer",
    name: "Engineering Explainer",
    summary: "Structural bridges, load vectors, 3D engineer presenter, and blueprint/daylight staging.",
    recommendedStyle: "cartoon-3d-ink",
    recommendedLight: "day",
    build: createEngineeringExplainerProject,
  },
  {
    id: "mechanical-product",
    name: "Mechanical & Product Cutaway",
    summary: "Studio pedestal, animated gear train, reciprocating piston, and orbit-reveal cameras.",
    recommendedStyle: "cartoon-3d-ink",
    recommendedLight: "studio",
    build: createMechanicalProductProject,
  },
  {
    id: "infrastructure",
    name: "Infrastructure & Civil Corridor",
    summary: "Highways, bridges, tunnel portals, tower cranes, excavators, and traffic flow.",
    recommendedStyle: "cartoon-3d-ink",
    recommendedLight: "day",
    build: createInfrastructureProject,
  },
  {
    id: "historical-reconstruction",
    name: "Historical Reconstruction",
    summary: "Riverbanks, cobblestone avenues, masonry arch bridges, market stalls, and period townscapes.",
    recommendedStyle: "cartoon-3d-ink",
    recommendedLight: "golden",
    build: createHistoricalReconstructionProject,
  },
  {
    id: "scientific-visualization",
    name: "Scientific Visualization",
    summary: "Blueprint grid, orbital trajectories, vector arrows, instanced particle fields, and lab presenter.",
    recommendedStyle: "clean-cel",
    recommendedLight: "blueprint",
    build: createScientificVisualizationProject,
  },
  {
    id: "what-if-scenario",
    name: "What-If Scenario",
    summary: "Comparative world scale with sudden event/impact bursts and atmospheric light shifts.",
    recommendedStyle: "cartoon-3d-ink",
    recommendedLight: "overcast",
    build: createWhatIfScenarioProject,
  },
  {
    id: "cinematic-storytelling",
    name: "Cinematic Storytelling",
    summary: "Urban street corridor, multi-story blocks, streetlights, traffic, and dramatic character framing.",
    recommendedStyle: "cartoon-3d-ink",
    recommendedLight: "golden",
    build: createCinematicStorytellingProject,
  },
];
