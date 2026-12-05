import { useEffect, useMemo, useRef, useState } from "react";
import { Player, type CallbackListener, type PlayerRef } from "@remotion/player";
import {
  BookOpen,
  Box,
  ChevronLeft,
  ChevronRight,
  Captions,
  Check,
  Copy,
  Film,
  Layers,
  Search,
  Terminal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { validateProjectManifest } from "@engine/core/AssetManifest";
import type { QualityMode, StylePresetId } from "@engine/core/types";
import { ASSET_CATALOGUE } from "@assets/catalogue";
import { PROJECTS } from "@projects/registry";
import {
  ALL_COMPOSITIONS,
  ProjectComposition,
  TEMPLATE_PREVIEW_PROJECTS,
  resolveCompositionProject,
} from "./remotion/ProjectComposition";

type InspectorTab = "timeline" | "assets" | "cli";

const STYLE_OPTIONS: { id: StylePresetId; label: string }[] = [
  { id: "cartoon-3d-ink", label: "Cartoon 3D + Ink" },
  { id: "clean-cel", label: "Clean Cel" },
  { id: "realistic-lit", label: "Realistic Lit" },
  { id: "blueprint-cad", label: "Blueprint CAD" },
];

const QUALITY_OPTIONS: { id: QualityMode; label: string }[] = [
  { id: "preview", label: "Preview (Fast)" },
  { id: "standard", label: "Standard (720p)" },
  { id: "production", label: "Production (1080p)" },
];

export default function App() {
  const playerRef = useRef<PlayerRef>(null);

  const [selectedId, setSelectedId] = useState<string>(ALL_COMPOSITIONS[0].id);
  const activeProject = useMemo(
    () => resolveCompositionProject(selectedId),
    [selectedId]
  );

  const [quality, setQuality] = useState<QualityMode>("preview");
  const [style, setStyle] = useState<StylePresetId>(activeProject.defaultStyle);
  const [showCaptions, setShowCaptions] = useState<boolean>(true);
  const [muteAudio, setMuteAudio] = useState<boolean>(false);
  const [currentFrame, setCurrentFrame] = useState<number>(0);

  const [activeTab, setActiveTab] = useState<InspectorTab>("timeline");
  const [assetSearch, setAssetSearch] = useState<string>("");
  const [assetCategory, setAssetCategory] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setStyle(activeProject.defaultStyle);
    setCurrentFrame(0);
    playerRef.current?.seekTo(0);
  }, [activeProject]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const onFrameUpdate: CallbackListener<"frameupdate"> = (e) => {
      setCurrentFrame(e.detail.frame);
    };

    player.addEventListener("frameupdate", onFrameUpdate);
    return () => {
      player.removeEventListener("frameupdate", onFrameUpdate);
    };
  }, [selectedId]);

  const currentBeat = useMemo(
    () =>
      activeProject.beats.find(
        (b) => currentFrame >= b.startFrame && currentFrame < b.endFrame
      ) ?? null,
    [activeProject.beats, currentFrame]
  );

  const currentShot = useMemo(
    () =>
      activeProject.shots.find(
        (s) => currentFrame >= s.startFrame && currentFrame < s.endFrame
      ) ?? activeProject.shots[0],
    [activeProject.shots, currentFrame]
  );

  const knownAssetIds = useMemo(
    () => new Set(ASSET_CATALOGUE.map((a) => a.id)),
    []
  );

  const manifestReport = useMemo(
    () => validateProjectManifest(activeProject, knownAssetIds),
    [activeProject, knownAssetIds]
  );

  const categories = useMemo(() => {
    const set = new Set(ASSET_CATALOGUE.map((a) => a.category));
    return ["all", ...Array.from(set)];
  }, []);

  const filteredAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return ASSET_CATALOGUE.filter((item) => {
      if (assetCategory !== "all" && item.category !== assetCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [assetSearch, assetCategory]);

  const inputProps = useMemo(
    () => ({
      projectId: activeProject.id,
      quality,
      style,
      showCaptions,
      muteAudio,
    }),
    [activeProject.id, quality, style, showCaptions, muteAudio]
  );

  const seekToFrame = (f: number) => {
    const clamped = Math.max(0, Math.min(activeProject.durationInFrames - 1, f));
    playerRef.current?.seekTo(clamped);
    setCurrentFrame(clamped);
  };

  const stepBeat = (delta: -1 | 1) => {
    if (activeProject.beats.length === 0) return;
    const idx = currentBeat ? currentBeat.index : 0;
    const nextIdx = Math.max(
      0,
      Math.min(activeProject.beats.length - 1, idx + delta)
    );
    seekToFrame(activeProject.beats[nextIdx].startFrame);
  };

  const copyCommand = (id: string, cmd: string) => {
    void navigator.clipboard?.writeText(cmd);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const cliCommands = [
    {
      id: "stills",
      label: "Render Keyframe Stills",
      cmd: `npm run render:stills -- --project ${activeProject.id} --scale 0.5 --quality ${quality} --style ${style}`,
    },
    {
      id: "sheet",
      label: "Build Contact Sheet",
      cmd: `npm run sheet -- --dir out/${activeProject.id}/stills --out out/${activeProject.id}/sheet.png`,
    },
    {
      id: "audio",
      label: "Mix Voiceover + Ducking",
      cmd: `npm run audio:mix -- --project ${activeProject.id}`,
    },
    {
      id: "video",
      label: "Render Final MP4",
      cmd: `npm run render:video -- --project ${activeProject.id} --quality ${quality} --style ${style}`,
    },
    {
      id: "qa",
      label: "Run Visual & Timing QA",
      cmd: `npm run qa:video -- --video out/${activeProject.id}/render.mp4 --stills out/${activeProject.id}/stills --project ${activeProject.id}`,
    },
  ];

  const durationSec = (activeProject.durationInFrames / activeProject.fps).toFixed(2);
  const currentSec = (currentFrame / activeProject.fps).toFixed(2);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Top Production Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded border border-amber-500/40 bg-amber-500/15 text-amber-400">
            <Film className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-slate-100">
              3D Animation Production Studio
            </h1>
            <p className="text-xs text-slate-400">
              Three.js + R3F + Remotion • Deterministic Voiceover-First Engine
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Project or template"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-amber-500 focus:outline-none"
          >
            <optgroup label="Production Projects">
              {PROJECTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </optgroup>
            <optgroup label="Scenario Templates (7)">
              {TEMPLATE_PREVIEW_PROJECTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </optgroup>
          </select>

          <select
            aria-label="Render quality"
            value={quality}
            onChange={(e) => setQuality(e.target.value as QualityMode)}
            className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-amber-500 focus:outline-none"
          >
            {QUALITY_OPTIONS.map((q) => (
              <option key={q.id} value={q.id}>
                {q.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Visual style preset"
            value={style}
            onChange={(e) => setStyle(e.target.value as StylePresetId)}
            className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-amber-500 focus:outline-none"
          >
            {STYLE_OPTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowCaptions((v) => !v)}
            className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium ${
              showCaptions
                ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                : "border-slate-700 bg-slate-800 text-slate-300"
            }`}
          >
            <Captions className="h-3.5 w-3.5" />
            Captions
          </button>

          <button
            type="button"
            onClick={() => setMuteAudio((v) => !v)}
            className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium ${
              !muteAudio
                ? "border-slate-700 bg-slate-800 text-slate-200"
                : "border-rose-500/50 bg-rose-500/15 text-rose-300"
            }`}
          >
            {muteAudio ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            {muteAudio ? "Muted" : "Audio"}
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_430px]">
        {/* Left: Viewport Stage */}
        <main className="flex min-h-0 flex-col items-center justify-between bg-slate-950 p-4">
          <div className="flex min-h-0 w-full flex-1 items-center justify-center">
            <div
              className="relative overflow-hidden rounded-lg border border-slate-800 bg-black shadow-2xl"
              style={{
                aspectRatio: `${activeProject.width} / ${activeProject.height}`,
                height: "100%",
                maxHeight: "calc(100vh - 150px)",
                maxWidth: "100%",
              }}
            >
              <Player
                ref={playerRef}
                component={ProjectComposition}
                inputProps={inputProps}
                durationInFrames={activeProject.durationInFrames}
                compositionWidth={activeProject.width}
                compositionHeight={activeProject.height}
                fps={activeProject.fps}
                controls
                loop
                style={{ width: "100%", height: "100%" }}
              />
            </div>
          </div>

          {/* Stage Footer Controls */}
          <div className="mt-3 flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stepBeat(-1)}
                className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-slate-200 hover:border-slate-500"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev Beat
              </button>
              <button
                type="button"
                onClick={() => stepBeat(1)}
                className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-slate-200 hover:border-slate-500"
              >
                Next Beat
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="font-mono text-slate-300">
              Frame {currentFrame}/{activeProject.durationInFrames - 1} ({currentSec}s /{" "}
              {durationSec}s @ {activeProject.fps}fps)
            </div>

            <div className="text-slate-400">
              Shot:{" "}
              <span className="font-medium text-amber-300">
                {currentShot ? `${currentShot.id}. ${currentShot.label}` : "—"}
              </span>
            </div>
          </div>
        </main>

        {/* Right: Inspector Panel */}
        <aside className="flex min-h-0 flex-col border-l border-slate-800 bg-slate-900/60">
          <nav className="grid grid-cols-3 border-b border-slate-800 text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab("timeline")}
              className={`flex items-center justify-center gap-1.5 border-b-2 px-3 py-2.5 ${
                activeTab === "timeline"
                  ? "border-amber-400 bg-slate-900 text-amber-300"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Beats & Shots
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("assets")}
              className={`flex items-center justify-center gap-1.5 border-b-2 px-3 py-2.5 ${
                activeTab === "assets"
                  ? "border-amber-400 bg-slate-900 text-amber-300"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              Assets ({ASSET_CATALOGUE.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("cli")}
              className={`flex items-center justify-center gap-1.5 border-b-2 px-3 py-2.5 ${
                activeTab === "cli"
                  ? "border-amber-400 bg-slate-900 text-amber-300"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <Terminal className="h-3.5 w-3.5" />
              Render & QA
            </button>
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {activeTab === "timeline" && (
              <div className="space-y-4">
                <section className="rounded border border-slate-800 bg-slate-900 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Project Summary
                    </h2>
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-amber-300">
                      {activeProject.templateCategory}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {activeProject.description}
                  </p>
                </section>

                <section>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Voiceover Visual Beats ({activeProject.beats.length})
                  </h3>
                  <div className="space-y-1.5">
                    {activeProject.beats.map((beat) => {
                      const active = currentBeat?.id === beat.id;
                      return (
                        <button
                          key={beat.id}
                          type="button"
                          onClick={() => seekToFrame(beat.startFrame)}
                          className={`w-full rounded border p-2.5 text-left ${
                            active
                              ? "border-amber-500/70 bg-amber-500/10"
                              : "border-slate-800 bg-slate-900/80 hover:border-slate-700"
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-mono text-amber-300">
                              Beat {beat.index + 1} • f{beat.startFrame}–{beat.endFrame}
                            </span>
                            <span className="font-mono text-slate-400">
                              {beat.start.toFixed(2)}s → {beat.end.toFixed(2)}s
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-100">{beat.text}</p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                              {beat.suggestedTransition}
                            </span>
                            {beat.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] text-sky-300"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Camera Shots ({activeProject.shots.length})
                  </h3>
                  <div className="space-y-1.5">
                    {activeProject.shots.map((s) => {
                      const active = currentShot?.id === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => seekToFrame(s.startFrame)}
                          className={`w-full rounded border px-2.5 py-2 text-left text-xs ${
                            active
                              ? "border-sky-500/70 bg-sky-500/10"
                              : "border-slate-800 bg-slate-900/70 hover:border-slate-700"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-slate-100">
                              {s.id}. {s.label}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400">
                              f{s.startFrame}–{s.endFrame}
                            </span>
                          </div>
                          <div className="mt-1 flex gap-2 text-[11px] text-slate-400">
                            <span>Light: {s.light}</span>
                            <span>•</span>
                            <span>Transition: {s.transitionIn ?? "cut"}</span>
                            {s.cameraPreset ? (
                              <>
                                <span>•</span>
                                <span>Cam: {s.cameraPreset}</span>
                              </>
                            ) : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {activeTab === "assets" && (
              <div className="space-y-3">
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={assetSearch}
                      onChange={(e) => setAssetSearch(e.target.value)}
                      placeholder="Search 18 categories, tags, builders..."
                      className="w-full rounded border border-slate-700 bg-slate-900 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <select
                    aria-label="Filter asset category"
                    value={assetCategory}
                    onChange={(e) => setAssetCategory(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === "all" ? "All Categories" : cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  {filteredAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className="rounded border border-slate-800 bg-slate-900/80 p-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-slate-100">{asset.name}</div>
                          <div className="font-mono text-[11px] text-amber-300">
                            {asset.id} • {asset.category}
                          </div>
                        </div>
                        <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                          {asset.license}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                        {asset.description}
                      </p>
                      <div className="mt-1.5 font-mono text-[10px] text-slate-500">
                        {asset.filePath}
                      </div>
                      <pre className="mt-1.5 overflow-x-auto rounded bg-slate-950 p-1.5 font-mono text-[10px] text-sky-300">
                        {asset.usage}
                      </pre>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "cli" && (
              <div className="space-y-3">
                <div className="rounded border border-slate-800 bg-slate-900 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200">
                      Manifest Validation
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[11px] ${
                        manifestReport.ok
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-rose-500/15 text-rose-300"
                      }`}
                    >
                      {manifestReport.ok ? "PASS" : "ISSUES FOUND"}
                    </span>
                  </div>
                  {manifestReport.issues.length > 0 ? (
                    <ul className="mt-2 space-y-1 text-[11px] text-amber-300">
                      {manifestReport.issues.map((iss, idx) => (
                        <li key={idx}>• {iss.message}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      All {activeProject.assetIds.length} declared assets verified, timeline valid, and zero reference leaks detected.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  {cliCommands.map((item) => (
                    <div
                      key={item.id}
                      className="rounded border border-slate-800 bg-slate-900/80 p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-200">{item.label}</span>
                        <button
                          type="button"
                          onClick={() => copyCommand(item.id, item.cmd)}
                          className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:border-slate-500"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="mt-1.5 overflow-x-auto rounded bg-slate-950 p-2 font-mono text-[11px] text-amber-200">
                        {item.cmd}
                      </pre>
                    </div>
                  ))}
                </div>

                <div className="rounded border border-slate-800 bg-slate-900/70 p-3 text-[11px] text-slate-400">
                  <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-200">
                    <BookOpen className="h-3.5 w-3.5 text-amber-400" />
                    Production Guides
                  </div>
                  See <code className="text-slate-200">AI_STUDIO_INSTRUCTIONS.md</code>,{" "}
                  <code className="text-slate-200">ASSET_CATALOGUE.md</code>, and{" "}
                  <code className="text-slate-200">docs/WORKFLOW_14_STEPS.md</code> for the full 14-step production workflow.
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
