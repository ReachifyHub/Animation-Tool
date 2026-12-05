import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  continueRender,
  delayRender,
  getInputProps,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import {
  BlendFunction,
  BloomEffect,
  ToneMappingEffect,
  ToneMappingMode,
} from "postprocessing";
import type {
  ProjectDefinition,
  QualityMode,
  SceneFrameOutput,
  ShotSpec,
  StylePresetId,
  VisualBeat,
} from "./types";
import { ResourceManager } from "./ResourceManager";
import { getQualityProfile, type QualityProfile } from "./QualityProfile";
import { InkPass, noInkFallback } from "../render/ink";
import { LensBlur, GrainEffect } from "../render/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../render/grade";
import { setShaderStyleMode } from "../render/shade";
import {
  computeTransitionState,
  findShotAtFrame,
} from "../world/transitions";
import {
  buildCaptionChunks,
  findBeatAtFrame,
  findCaptionAtFrame,
} from "../voice/VoiceBeatEngine";
import { duckVolumeAtFrame } from "../audio/AudioCueEngine";

export interface PostOverrides {
  ink?: boolean;
  lens?: boolean;
  bloom?: boolean;
  grade?: boolean;
  grain?: boolean;
  dpr?: number;
}

export interface SceneCompositionProps {
  project: ProjectDefinition;
  quality?: QualityMode;
  style?: StylePresetId;
  showCaptions?: boolean;
  muteAudio?: boolean;
  debugInk?: number;
  postOverrides?: PostOverrides;
}

const makeBloom = (levels: number): BloomEffect => {
  const b = new BloomEffect({
    blendFunction: BlendFunction.ADD,
    intensity: 0.5,
    luminanceThreshold: 1.0,
    luminanceSmoothing: 0.2,
    mipmapBlur: true,
    levels,
    radius: 0.6,
  });
  const mip = b.mipmapBlurPass;
  const origSetSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) =>
    origSetSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

const _fwd = new THREE.Vector3();
const _focusPt = new THREE.Vector3();

const resolveMediaSrc = (src: string): string => {
  if (
    src.startsWith("http://") ||
    src.startsWith("https://") ||
    src.startsWith("data:") ||
    src.startsWith("blob:")
  ) {
    return src;
  }
  return staticFile(src.replace(/^\//, ""));
};

interface SceneInnerProps {
  project: ProjectDefinition;
  shot: ShotSpec;
  beat: VisualBeat | null;
  profile: QualityProfile;
  style: StylePresetId;
  blurBoost: number;
  debugInk: number;
  postOverrides: PostOverrides;
}

const SceneInner: React.FC<SceneInnerProps> = ({
  project,
  shot,
  beat,
  profile,
  style,
  blurBoost,
  debugInk,
  postOverrides,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { camera, scene, gl } = useThree();
  const cam = camera as THREE.PerspectiveCamera;

  const resources = useMemo(() => new ResourceManager(), []);
  const controller = useMemo(() => project.createScene(), [project]);
  const [ready, setReady] = useState(false);
  const initCalledRef = useRef(false);

  const fx = useMemo(() => {
    const inkColor = style === "blueprint-cad" ? "#38bdf8" : "#030303";
    return {
      ink: new InkPass(scene, cam, { color: inkColor }),
      lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
      bloom: makeBloom(profile.bloomLevels),
      tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
      grade: new GradeEffect(GRADES[shot.light], GRADE_STRENGTH[shot.light]),
      grain: new GrainEffect({ amount: 0.02, cellPx: 1.5 }),
    };
  }, [scene, cam, profile.bloomLevels, style]);

  useEffect(() => {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
  }, [gl]);

  useEffect(() => {
    let cancelled = false;
    const handle = delayRender(`init-scene:${project.id}`);

    const runInit = async () => {
      try {
        if (controller.init && !initCalledRef.current) {
          initCalledRef.current = true;
          await controller.init(scene, resources, {
            quality: profile.mode,
            style,
            fps,
            width,
            height,
          });
          // Apply shadow map quality constraints cleanly
          scene.traverse((obj) => {
            const dl = obj as THREE.DirectionalLight;
            if (dl.isDirectionalLight && dl.castShadow && dl.shadow) {
              if (dl.shadow.mapSize.width !== profile.shadowMapSize) {
                dl.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
                dl.shadow.map?.dispose();
                dl.shadow.map = null;
              }
            }
          });
        }
        if (!cancelled) setReady(true);
      } finally {
        continueRender(handle);
      }
    };

    void runInit();

    return () => {
      cancelled = true;
      initCalledRef.current = false;
      setReady(false);
      controller.dispose();
      resources.disposeAll();
    };
  }, [controller, resources, scene, project.id, profile.mode, profile.shadowMapSize, style, fps, width, height]);

  useEffect(() => {
    return () => {
      fx.ink.dispose();
      fx.lens.dispose();
      fx.bloom.dispose();
      fx.tone.dispose();
      fx.grade.dispose();
      fx.grain.dispose();
    };
  }, [fx]);

  const useInk =
    profile.inkEnabled &&
    style !== "realistic-lit" &&
    (postOverrides.ink ?? true);
  const useLens = profile.lensEnabled && (postOverrides.lens ?? true);
  const useBloom = profile.bloomEnabled && (postOverrides.bloom ?? true);
  const useGrade = postOverrides.grade ?? true;
  const useGrain = profile.grainEnabled && (postOverrides.grain ?? false);

  if (ready) {
    setShaderStyleMode(style);
    const shotSpan = Math.max(1, shot.endFrame - shot.startFrame);
    const shotProgress = Math.max(0, Math.min(1, (frame - shot.startFrame) / shotSpan));
    const totalProgress = Math.max(
      0,
      Math.min(1, frame / Math.max(1, project.durationInFrames - 1))
    );

    const out: SceneFrameOutput | void = controller.update(
      {
        frame,
        time: frame / fps,
        fps,
        width,
        height,
        shot,
        beat,
        quality: profile.mode,
        style,
        progress: totalProgress,
        shotProgress,
      },
      cam,
      scene
    );

    noInkFallback(scene);

    cam.getWorldDirection(_fwd);
    if (out?.focus) {
      _focusPt.set(out.focus[0], out.focus[1], out.focus[2]);
      fx.lens.focus = Math.max(0.3, _focusPt.sub(cam.position).dot(_fwd));
    } else {
      fx.lens.focus = 12;
    }
    fx.lens.cInf = (out?.dofBlur ?? 0) + blurBoost;
    fx.ink.debug = debugInk;
    fx.ink.enabledInk = useInk;
    gradeFor(fx.grade, out?.grade ?? shot.light);
    fx.grain.seed = frame;
  }

  return (
    <EffectComposer multisampling={profile.multisampling}>
      {useInk ? <primitive object={fx.ink} dispose={null} /> : <></>}
      {useLens ? <primitive object={fx.lens.pre} dispose={null} /> : <></>}
      {useLens ? <primitive object={fx.lens.main} dispose={null} /> : <></>}
      {useBloom ? <primitive object={fx.bloom} dispose={null} /> : <></>}
      <primitive object={fx.tone} dispose={null} />
      {useGrade ? <primitive object={fx.grade} dispose={null} /> : <></>}
      {useGrain ? <primitive object={fx.grain} dispose={null} /> : <></>}
    </EffectComposer>
  );
};

export const SceneComposition: React.FC<SceneCompositionProps> = ({
  project,
  quality = "standard",
  style,
  showCaptions = false,
  muteAudio = false,
  debugInk = 0,
  postOverrides = {},
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const inputProps = getInputProps() as {
    quality?: QualityMode;
    style?: StylePresetId;
    showCaptions?: boolean;
    post?: PostOverrides;
  };

  const effectiveQuality = inputProps.quality ?? quality;
  const profile = getQualityProfile(effectiveQuality);
  const effectiveStyle = inputProps.style ?? style ?? project.defaultStyle;
  const mergedPost: PostOverrides = { ...postOverrides, ...(inputProps.post ?? {}) };
  const captionsVisible = inputProps.showCaptions ?? showCaptions;

  const { shot, prevShot } = findShotAtFrame(project.shots, frame);
  const beat = findBeatAtFrame(project.beats, frame);
  const trans = computeTransitionState(shot, prevShot, frame);

  const captionChunks = useMemo(
    () => buildCaptionChunks(project.voiceover?.words ?? [], fps, 6),
    [project.voiceover?.words, fps]
  );
  const activeCaption = captionsVisible ? findCaptionAtFrame(captionChunks, frame) : null;

  const renderCanvasForShot = (
    targetShot: ShotSpec,
    key: string,
    alpha = 1,
    clipStyle?: React.CSSProperties
  ) => (
    <AbsoluteFill key={key} style={{ opacity: alpha, ...clipStyle }}>
      <ThreeCanvas
        width={width}
        height={height}
        dpr={mergedPost.dpr ?? profile.dpr}
        shadows
        gl={{
          antialias: false,
          stencil: false,
          powerPreference: "high-performance",
          toneMappingExposure: 1.0,
        }}
        camera={{ fov: 40, near: 0.2, far: 1500 }}
      >
        <SceneInner
          project={project}
          shot={targetShot}
          beat={beat}
          profile={profile}
          style={targetShot.style ?? effectiveStyle}
          blurBoost={trans.blurPulseCoC}
          debugInk={debugInk}
          postOverrides={mergedPost}
        />
      </ThreeCanvas>
    </AbsoluteFill>
  );

  const wipeClipStyle: React.CSSProperties | undefined =
    trans.kind === "wipe" && trans.wipeReveal < 1
      ? { clipPath: `inset(0 ${((1 - trans.wipeReveal) * 100).toFixed(2)}% 0 0)` }
      : trans.kind === "iris" && trans.irisRadiusPct < 140
        ? { clipPath: `circle(${trans.irisRadiusPct.toFixed(1)}% at 50% 50%)` }
        : undefined;

  return (
    <AbsoluteFill style={{ background: effectiveStyle === "blueprint-cad" ? "#0b192c" : "#cfe3f2" }}>
      {profile.dualCanvasCrossfade && trans.crossfade.active && prevShot
        ? renderCanvasForShot(prevShot, "prev-canvas", trans.crossfade.prevAlpha)
        : null}

      {renderCanvasForShot(shot, "main-canvas", 1, wipeClipStyle)}

      {trans.flashOpacity > 0 ? (
        <AbsoluteFill
          style={{
            backgroundColor: "#ffffff",
            opacity: trans.flashOpacity,
            pointerEvents: "none",
          }}
        />
      ) : null}

      {activeCaption ? (
        <div
          style={{
            position: "absolute",
            left: "7%",
            right: "7%",
            bottom: "6%",
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(10, 14, 24, 0.78)",
              color: "#f8fafc",
              padding: "10px 20px",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.16)",
              fontFamily: "'Inter', system-ui, sans-serif",
              fontSize: Math.round(height * 0.023),
              fontWeight: 700,
              textAlign: "center",
              lineHeight: 1.3,
              textShadow: "0 2px 6px rgba(0,0,0,0.65)",
            }}
          >
            {activeCaption.words.map((w, idx) => {
              const spoken = frame / fps >= w.start && frame / fps <= w.end + 0.05;
              return (
                <span
                  key={`${w.word}-${idx}`}
                  style={{
                    color: spoken ? "#fbbf24" : "#f8fafc",
                    marginRight: idx < activeCaption.words.length - 1 ? "0.28em" : 0,
                  }}
                >
                  {w.word}
                </span>
              );
            })}
          </div>
        </div>
      ) : null}

      {!muteAudio && project.voiceover?.audioSrc ? (
        <Audio src={resolveMediaSrc(project.voiceover.audioSrc)} volume={1} />
      ) : null}

      {!muteAudio
        ? project.audioCues.map((cue) => {
            const src = resolveMediaSrc(cue.src);
            return (
              <Sequence
                key={cue.id}
                from={cue.frame}
                durationInFrames={cue.durationFrames}
              >
                <Audio
                  src={src}
                  loop={cue.loop}
                  volume={(f) => {
                    const globalFrame = cue.frame + f;
                    const base = cue.volume ?? (cue.kind === "music" ? 0.34 : 0.7);
                    let fade = 1;
                    if (cue.fadeInFrames && cue.fadeInFrames > 0) {
                      fade = Math.min(fade, Math.max(0, Math.min(1, f / cue.fadeInFrames)));
                    }
                    if (cue.fadeOutFrames && cue.durationFrames) {
                      const rem = cue.durationFrames - f;
                      fade = Math.min(fade, Math.max(0, Math.min(1, rem / cue.fadeOutFrames)));
                    }
                    if (cue.kind === "music" && project.voiceover?.words?.length) {
                      return (
                        duckVolumeAtFrame(
                          globalFrame,
                          fps,
                          project.voiceover.words,
                          base,
                          base * 0.38
                        ) * fade
                      );
                    }
                    return base * fade;
                  }}
                />
              </Sequence>
            );
          })
        : null}
    </AbsoluteFill>
  );
};
