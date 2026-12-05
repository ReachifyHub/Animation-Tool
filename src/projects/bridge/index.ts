import type { ProjectDefinition } from "@engine/core/types";
import {
  BRIDGE_BEATS,
  BRIDGE_FPS,
  BRIDGE_SHOT_SPECS,
  BRIDGE_TOTAL,
  BRIDGE_WORDS,
} from "./story";
import { createBridgeSceneController } from "./world";

export const bridgeProject: ProjectDefinition = {
  id: "bridge-broughton-1831",
  title: "The Bridge That Fell for a Song",
  description:
    "Historical engineering reconstruction of the 1831 Broughton Suspension Bridge collapse driven by synchronized rhythmic resonance.",
  templateCategory: "historical-reconstruction",
  fps: BRIDGE_FPS,
  width: 1080,
  height: 1920,
  durationInFrames: BRIDGE_TOTAL,
  defaultStyle: "cartoon-3d-ink",
  defaultLight: "day",
  voiceover: {
    words: BRIDGE_WORDS,
    authoritativeDurationSec: BRIDGE_TOTAL / BRIDGE_FPS,
  },
  beats: BRIDGE_BEATS,
  shots: BRIDGE_SHOT_SPECS,
  audioCues: [],
  assetIds: [
    "char2d-soldier",
    "char2d-citizen",
    "bldg-gabled-house",
    "bldg-church",
    "bldg-windmill",
    "city-market-stall",
    "veh-hand-cart",
    "veh-canoe",
    "nat-trees-veg-factory",
    "nat-flower-cluster",
    "nat-lily-pad",
    "nat-water-rig",
    "fx-2d-comic-callouts",
  ],
  createScene: createBridgeSceneController,
};
