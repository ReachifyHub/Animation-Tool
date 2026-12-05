import { parseWordTimestamps } from "@engine/voice/VoiceBeatEngine";
import { createEngineeringExplainerProject } from "@templates/scenarios/engineering-explainer";
import rawWords from "./words.json";

const words = parseWordTimestamps(rawWords);

export const starterProject = createEngineeringExplainerProject({
  id: "starter-suspension-explainer",
  title: "How Suspension Cables Carry Load",
  description:
    "Voiceover-first 3D engineering explainer built from word timestamps, procedural bridge trusses, force vectors, and an animated 3D engineer.",
  words,
  voiceoverSrc: "/projects/starter/voiceover.wav",
  musicSrc: "/projects/starter/music.wav",
  fps: 30,
  width: 1080,
  height: 1920,
  style: "cartoon-3d-ink",
  light: "day",
});
