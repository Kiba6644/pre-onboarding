"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  PlayCircle,
  FileText,
  CheckCircle2,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Clock,
  Sparkles,
  ArrowLeft,
  ExternalLink,
  Video,
  RotateCcw,
  AlertTriangle,
  Play,
  Pause,
  Layers,
  Volume2,
  ShieldAlert,
  Info,
  MonitorPlay,
} from "lucide-react";
import { triggerCelebration } from "@/lib/confetti";
import { PracticePitchStudio } from "./PracticePitchStudio";

export interface LessonData {
  id: string;
  moduleId: string;
  type: "VIDEO" | "PDF" | "TEXT";
  title: string;
  source: string;
  urlOrFileKey?: string | null;
  content?: string | null;
  durationSec?: number | null;
  sortOrder: number;
  progress: {
    status: string;
    positionSec: number;
    completedAt?: string | null;
  };
}

export interface ModuleData {
  id: string;
  companyId: string;
  title: string;
  description: string;
  category: string;
  progressPct: number;
  totalLessons: number;
  completedLessons: number;
  lessons: LessonData[];
}

export interface LessonViewerProps {
  slug: string;
  module: ModuleData;
  initialLessonId?: string;
  tokens: {
    primary: string;
    primaryFg: string;
    primaryLight: string;
    accent: string;
    accentHover: string;
    accentLight: string;
    bg: string;
  };
}

const WALKTHROUGH_SLIDES = [
  {
    step: "01",
    pillar: "Pillar 1 · 0:00–0:20",
    badge: "The Hook & Downtime Cost",
    title: "Framing the $300,000/Hour Operational Crisis",
    persona: "Sarah Jenkins, VP of Engineering",
    problem: "4,000+ false alerts/week · 35% sprint cycles wasted on Sev-1 troubleshooting",
    verbatim: `"Sarah, enterprise cloud outages currently cost tier-one FinTech platforms over $300,000 an hour, yet your senior engineering teams are burning 35% of their sprint cycles sifting through thousands of noisy alerts from legacy APMs."`,
    keyPoints: [
      "Immediate economic resonance: skip generic introductions or company history.",
      "Quantified pain: $300,000/hr downtime risk and senior developer alert fatigue.",
      "Positions you as an executive peer diagnosing high-stakes systemic friction.",
    ],
  },
  {
    step: "02",
    pillar: "Pillar 2 · 0:20–0:45",
    badge: "The Solution Pivot",
    title: "ApexCloud AI: Autonomous Telemetry & Root Cause in <3s",
    persona: "Technical Architecture & Scalability",
    problem: "Manual post-mortem delays · Code rewrites required by legacy APM agents",
    verbatim: `"ApexCloud AI transforms that chaos into automated resilience. Our autonomous telemetry engine deploys across your Kubernetes clusters in five minutes with zero agents, learns normal baselines, and isolates root causes in under three seconds before users feel an impact."`,
    keyPoints: [
      "5-minute zero-agent instant deployment over OpenTelemetry and Kubernetes.",
      "Predictive root-cause isolation in under 3 seconds using graph neural networks.",
      "Autonomous healing rollback triggers before user-facing availability degrades.",
    ],
  },
  {
    step: "03",
    pillar: "Pillar 3 · 0:45–0:70",
    badge: "Quantified Proof & Compliance",
    title: "40% Sev-1 Incident Reduction + Enterprise Assurance",
    persona: "Risk & Governance Mandates",
    problem: "Regulatory compliance scrutiny (SOC 2, DPDP Act) · Security fear of production AI",
    verbatim: `"Customers running ApexCloud in regulated banking have slashed Sev-1 production incidents by 40% in their first 30 days, while maintaining full SOC 2 Type II and India DPDP Act compliance with zero external data egress."`,
    keyPoints: [
      "Verified 40% reduction in high-severity Sev-1 production incidents.",
      "Runs completely in-VPC or on-premise with strict zero external data egress.",
      "Built from the ground up to satisfy SOC 2 Type II and India DPDP Act mandates.",
    ],
  },
  {
    step: "04",
    pillar: "Pillar 4 · 0:70–0:90",
    badge: "Decisive Call-to-Action",
    title: "The Low-Friction 15-Minute Architectural Benchmark",
    persona: "Next Step Commitment",
    problem: "Vague endings ('let me know when you have time') kill deal momentum",
    verbatim: `"Can we schedule a focused 15-minute architectural demonstration this Thursday to benchmark your staging cluster telemetry?"`,
    keyPoints: [
      "Specific low-friction commitment: 15-minute architectural demonstration.",
      "Targeted objective: Benchmark staging cluster telemetry.",
      "Vocal delivery: Maintain 130–160 WPM cadence with deliberate, confident pauses.",
    ],
  },
];

function YoutubeIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

function getEmbedUrl(rawUrl: string): string {
  if (!rawUrl) return "";
  if (rawUrl.includes("/embed/")) return rawUrl;

  const ytMatch = rawUrl.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]+)/);
  if (ytMatch && ytMatch[1]) {
    return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`;
  }

  const vimeoMatch = rawUrl.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch && vimeoMatch[1]) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }

  return rawUrl;
}

function isEmbedVideo(urlOrKey?: string | null, source?: string): boolean {
  if (!urlOrKey) return false;
  if (source === "EMBED") return true;
  return (
    urlOrKey.includes("youtube.com") ||
    urlOrKey.includes("youtu.be") ||
    urlOrKey.includes("vimeo.com") ||
    urlOrKey.includes("drive.google.com")
  );
}

export function LessonViewer({
  slug,
  module,
  initialLessonId,
  tokens,
}: LessonViewerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryLessonId = searchParams.get("lesson");

  // Determine active lesson
  const defaultLesson =
    module.lessons.find((l) => l.id === (queryLessonId || initialLessonId)) ||
    module.lessons.find((l) => l.progress.status !== "COMPLETED") ||
    module.lessons[0];

  const [activeLessonId, setActiveLessonId] = useState<string>(
    defaultLesson?.id || module.lessons[0]?.id
  );

  const [lessonsState, setLessonsState] = useState<LessonData[]>(module.lessons);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Video Streaming State Management
  const [playerMode, setPlayerMode] = useState<"DIRECT" | "EMBED" | "CANVAS">("DIRECT");
  const [hasVideoError, setHasVideoError] = useState(false);
  const [videoReloadKey, setVideoReloadKey] = useState(0);
  const [watchProgressPct, setWatchProgressPct] = useState(0);

  // Interactive Walkthrough Canvas States
  const [canvasStep, setCanvasStep] = useState(0);
  const [canvasAutoPlay, setCanvasAutoPlay] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSavedPosRef = useRef<number>(0);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const activeLesson = lessonsState.find((l) => l.id === activeLessonId) || lessonsState[0];
  const activeIndex = lessonsState.findIndex((l) => l.id === activeLessonId);
  const hasPrevious = activeIndex > 0;
  const hasNext = activeIndex < lessonsState.length - 1;

  // Sync with URL query parameter if present
  useEffect(() => {
    if (queryLessonId && queryLessonId !== activeLessonId) {
      const match = lessonsState.find((l) => l.id === queryLessonId);
      if (match) setActiveLessonId(queryLessonId);
    }
  }, [queryLessonId, lessonsState, activeLessonId]);

  // Reset video state on lesson change
  useEffect(() => {
    setHasVideoError(false);
    setCanvasStep(0);
    setCanvasAutoPlay(false);
    setWatchProgressPct(0);
    setPlayerMode("DIRECT");
  }, [activeLessonId]);

  // Set resume position when switching to video lesson
  useEffect(() => {
    if (activeLesson?.type === "VIDEO" && videoRef.current && playerMode === "DIRECT") {
      const resumePos = activeLesson.progress.positionSec || 0;
      if (resumePos > 0 && Math.abs(videoRef.current.currentTime - resumePos) > 2) {
        videoRef.current.currentTime = resumePos;
        lastSavedPosRef.current = resumePos;
      }
    }
  }, [activeLessonId, activeLesson, playerMode, videoReloadKey]);

  // Auto-play timer for Interactive Canvas Walkthrough
  useEffect(() => {
    if (playerMode !== "CANVAS" || !canvasAutoPlay) return;

    const timer = setInterval(() => {
      setCanvasStep((prev) => {
        if (prev < WALKTHROUGH_SLIDES.length - 1) {
          return prev + 1;
        } else {
          // Reached end of walkthrough, auto-mark completed
          if (activeLesson?.progress.status !== "COMPLETED") {
            sendProgressUpdate(activeLesson.id, activeLesson.durationSec || 180, "COMPLETED");
          }
          setCanvasAutoPlay(false);
          return prev;
        }
      });
    }, 6000);

    return () => clearInterval(timer);
  }, [playerMode, canvasAutoPlay, activeLesson]);

  // Save lesson progress API helper
  const sendProgressUpdate = async (
    lessonId: string,
    positionSec: number,
    status?: string
  ) => {
    try {
      setIsSaving(true);
      const res = await fetch(`/api/lessons/${lessonId}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ positionSec, status }),
      });

      if (res.ok) {
        const data = await res.json();
        const updatedProgress = data.progress;

        setLessonsState((prev) =>
          prev.map((l) =>
            l.id === lessonId
              ? {
                  ...l,
                  progress: {
                    status: updatedProgress.status,
                    positionSec: updatedProgress.positionSec,
                    completedAt: updatedProgress.completedAt,
                  },
                }
              : l
          )
        );

        if (status === "COMPLETED" || updatedProgress.status === "COMPLETED") {
          setSaveMessage("Lesson completed!");
          triggerCelebration({ count: 45, spread: 60 });
          setTimeout(() => setSaveMessage(null), 3000);
        }
      }
    } catch (err) {
      console.error("Failed to update progress:", err);
    } finally {
      setIsSaving(false);
    }
  };

  // Video timeupdate listener
  const handleVideoTimeUpdate = () => {
    if (!videoRef.current || !activeLesson) return;

    const current = videoRef.current.currentTime;
    const duration = videoRef.current.duration || activeLesson.durationSec || 0;
    const isAlreadyCompleted = activeLesson.progress.status === "COMPLETED";

    if (duration > 0) {
      const pct = Math.min(100, Math.round((current / duration) * 100));
      setWatchProgressPct(pct);

      // Auto-mark completed at >= 90% watched
      if (current >= duration * 0.9 && !isAlreadyCompleted) {
        sendProgressUpdate(activeLesson.id, current, "COMPLETED");
        return;
      }
    }

    // Debounce position autosave every 5 seconds
    if (Math.abs(current - lastSavedPosRef.current) >= 5) {
      lastSavedPosRef.current = current;

      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => {
        sendProgressUpdate(activeLesson.id, current, isAlreadyCompleted ? "COMPLETED" : "IN_PROGRESS");
      }, 1000);
    }
  };

  // Mark lesson as complete explicitly
  const handleMarkComplete = async () => {
    if (!activeLesson) return;
    const currentPos = activeLesson.type === "VIDEO" && videoRef.current ? videoRef.current.currentTime : (activeLesson.durationSec || 180);
    await sendProgressUpdate(activeLesson.id, currentPos, "COMPLETED");
  };

  // Switch lesson and update URL
  const selectLesson = (lesson: LessonData) => {
    setActiveLessonId(lesson.id);
    router.replace(`/c/${slug}/modules/${module.id}?lesson=${lesson.id}`, { scroll: false });
  };

  const completedCount = lessonsState.filter((l) => l.progress.status === "COMPLETED").length;
  const progressPercent = Math.round((completedCount / lessonsState.length) * 100);

  // Video source resolution
  const primaryDirectUrl =
    activeLesson?.urlOrFileKey &&
    !activeLesson.urlOrFileKey.includes("youtube.com") &&
    !activeLesson.urlOrFileKey.includes("youtu.be")
      ? activeLesson.urlOrFileKey
      : "/videos/executive-pitch-walkthrough.mp4";

  const fallbackYoutubeUrl =
    activeLesson?.urlOrFileKey &&
    (activeLesson.urlOrFileKey.includes("youtube.com") || activeLesson.urlOrFileKey.includes("youtu.be"))
      ? getEmbedUrl(activeLesson.urlOrFileKey)
      : "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1";

  const currentSlide = WALKTHROUGH_SLIDES[canvasStep];

  return (
    <div className="flex flex-col lg:flex-row gap-6 min-h-[calc(100vh-140px)]">
      {/* Quiet Side Rail: Lesson List (Free Navigation) */}
      <aside className="w-full lg:w-80 shrink-0 space-y-4">
        {/* Module Header Pill */}
        <div className="card-paper p-4 space-y-3">
          <Link
            href={`/c/${slug}/dashboard`}
            className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </Link>

          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
              {module.category}
            </span>
            <h2 className="text-base font-bold tracking-tight text-ink leading-tight mt-0.5">
              {module.title}
            </h2>
          </div>

          {/* Module Progress Bar */}
          <div className="space-y-1.5 pt-1 border-t border-border-subtle">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-ink-muted">{completedCount} of {lessonsState.length} done</span>
              <span className="font-bold" style={{ color: tokens.primary }}>
                {progressPercent}%
              </span>
            </div>
            <div className="h-1.5 bg-surface-subtle rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progressPercent}%`,
                  backgroundColor: progressPercent === 100 ? "#10B981" : tokens.primary,
                }}
              />
            </div>
          </div>
        </div>

        {/* Quiet Lesson Rail */}
        <div className="card-paper overflow-hidden divide-y divide-border-subtle">
          <div className="p-3 bg-surface-subtle border-b border-border text-[11px] font-mono uppercase font-semibold text-ink-muted flex items-center justify-between">
            <span>Lessons</span>
            <span className="text-ink-faint">Free Navigation</span>
          </div>

          <div className="divide-y divide-border-subtle max-h-[600px] overflow-y-auto">
            {lessonsState.map((lesson, idx) => {
              const isActive = lesson.id === activeLessonId;
              const isCompleted = lesson.progress.status === "COMPLETED";
              const isInProgress = lesson.progress.status === "IN_PROGRESS";

              return (
                <button
                  key={lesson.id}
                  onClick={() => selectLesson(lesson)}
                  className={`w-full text-left p-3.5 transition-all flex items-start gap-3 hover:bg-surface-subtle ${
                    isActive ? "bg-white border-l-4 shadow-2xs font-semibold" : ""
                  }`}
                  style={isActive ? { borderLeftColor: tokens.primary } : {}}
                >
                  <div className="mt-0.5 shrink-0">
                    {isCompleted ? (
                      <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    ) : isInProgress ? (
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center font-mono text-[10px] font-bold"
                        style={{ backgroundColor: tokens.primaryLight, color: tokens.primary }}
                      >
                        {idx + 1}
                      </span>
                    ) : (
                      <span className="w-5 h-5 rounded-full bg-surface-subtle border border-border text-ink-muted flex items-center justify-center font-mono text-[10px]">
                        {idx + 1}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-ink-muted mb-0.5">
                      <span>{lesson.type}</span>
                      {lesson.durationSec ? (
                        <>
                          <span>·</span>
                          <span>{Math.round(lesson.durationSec / 60)} min</span>
                        </>
                      ) : null}
                    </div>
                    <p
                      className={`text-xs leading-snug truncate ${
                        isActive ? "text-ink font-bold" : "text-ink-muted"
                      }`}
                    >
                      {lesson.title}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Lesson Content Area */}
      <div className="flex-1 min-w-0 space-y-6 animate-fade-in-up">
        {/* Content Header Card */}
        <div className="card-paper p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded font-semibold bg-surface-subtle text-ink-muted uppercase">
                  Lesson {activeIndex + 1} of {lessonsState.length} · {activeLesson?.type}
                </span>

                {activeLesson?.progress.status === "COMPLETED" ? (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold flex items-center gap-1 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    Completed
                  </span>
                ) : activeLesson?.progress.status === "IN_PROGRESS" ? (
                  <span
                    className="text-[10px] font-mono px-2 py-0.5 rounded font-semibold"
                    style={{ backgroundColor: tokens.accentLight, color: tokens.accentHover }}
                  >
                    In Progress
                  </span>
                ) : null}

                {saveMessage && (
                  <span className="text-[10px] font-mono text-emerald-700 animate-fade-in">
                    {saveMessage}
                  </span>
                )}
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-ink">
                {activeLesson?.title}
              </h1>
            </div>
          </div>

          {/* Active Lesson Renderer by Type */}
          <div className="pt-2">
            {/* 1. VIDEO TYPE - ROCK-SOLID MULTI-SOURCE PLAYER */}
            {activeLesson?.type === "VIDEO" && (
              <div className="space-y-4">
                {/* Fallback Toggle Switch Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-surface-subtle border border-border-subtle rounded-lg">
                  <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <MonitorPlay className="w-4 h-4 text-ink-faint" />
                    <span className="font-medium text-ink">Streaming Source:</span>
                  </div>

                  <div className="inline-flex items-center p-0.5 bg-white border border-border rounded-lg shadow-2xs">
                    <button
                      type="button"
                      onClick={() => {
                        setPlayerMode("DIRECT");
                        setHasVideoError(false);
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold transition-all ${
                        playerMode === "DIRECT" && !hasVideoError
                          ? "bg-slate-900 text-white shadow-xs"
                          : "text-ink-muted hover:text-ink"
                      }`}
                      title="Direct HTML5 MP4 Stream (high reliability CDN/local)"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>Direct MP4 Stream</span>
                      <span className="text-[9px] uppercase font-mono px-1 rounded bg-emerald-500/20 text-emerald-700 font-bold ml-0.5">
                        1080p
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPlayerMode("EMBED");
                        setHasVideoError(false);
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold transition-all ${
                        playerMode === "EMBED"
                          ? "bg-slate-900 text-white shadow-xs"
                          : "text-ink-muted hover:text-ink"
                      }`}
                      title="Alternative YouTube Embed"
                    >
                      <YoutubeIcon className="w-3.5 h-3.5 text-red-500" />
                      <span>YouTube Embed</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPlayerMode("CANVAS");
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold transition-all ${
                        playerMode === "CANVAS" || hasVideoError
                          ? "bg-amber-600 text-white shadow-xs"
                          : "text-ink-muted hover:text-ink"
                      }`}
                      title="Zero-block Interactive Walkthrough Canvas"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>Interactive Canvas</span>
                    </button>
                  </div>
                </div>

                {/* Video Player Display */}
                {playerMode === "DIRECT" && !hasVideoError && (
                  <div className="space-y-3">
                    <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-video shadow-md border border-slate-800">
                      <video
                        ref={videoRef}
                        key={`vid-${activeLesson.id}-${videoReloadKey}`}
                        controls
                        playsInline
                        preload="metadata"
                        controlsList="nodownload"
                        poster="/videos/executive-pitch-poster.svg"
                        onTimeUpdate={handleVideoTimeUpdate}
                        onError={() => setHasVideoError(true)}
                        className="w-full h-full object-contain"
                      >
                        {primaryDirectUrl && <source src={primaryDirectUrl} type="video/mp4" />}
                        <source src="/videos/executive-pitch-walkthrough.mp4" type="video/mp4" />
                        <source src="https://vjs.zencdn.net/v/oceans.mp4" type="video/mp4" />
                        <source src="https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4" type="video/mp4" />
                        Your browser does not support HTML5 video playback.
                      </video>
                    </div>

                    {/* Progress tracking & stream status pill */}
                    <div className="p-3 bg-surface-subtle rounded-lg border border-border-subtle flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Direct MP4 active: automatic completion at <strong>90% watched</strong>.</span>
                        {watchProgressPct > 0 && (
                          <span className="font-mono text-[10px] bg-white px-2 py-0.5 rounded border border-border font-semibold text-ink">
                            Watched: {watchProgressPct}%
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {activeLesson.progress.positionSec > 0 && (
                          <span className="font-mono text-[11px] text-ink-faint">
                            Resumed at: {Math.floor(activeLesson.progress.positionSec / 60)}:
                            {Math.floor(activeLesson.progress.positionSec % 60).toString().padStart(2, "0")}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setVideoReloadKey((k) => k + 1)}
                          className="px-2 py-1 rounded text-[11px] font-medium border border-border bg-white hover:bg-surface text-ink flex items-center gap-1 transition-colors"
                          title="Reload direct video stream"
                        >
                          <RotateCcw className="w-3 h-3 text-ink-muted" />
                          <span>Reload</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* YouTube Embed Player */}
                {playerMode === "EMBED" && !hasVideoError && (
                  <div className="space-y-3">
                    <div className="relative rounded-xl overflow-hidden bg-black aspect-video shadow-md border border-slate-800">
                      <iframe
                        src={fallbackYoutubeUrl}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        title={activeLesson.title}
                      />
                    </div>

                    <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800 flex items-center justify-between text-xs text-amber-900 dark:text-amber-200">
                      <div className="flex items-center gap-2">
                        <Info className="w-3.5 h-3.5 text-amber-600" />
                        <span>YouTube stream active. If blocked by adblockers or firewalls, switch to &ldquo;Direct MP4 Stream&rdquo;.</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPlayerMode("DIRECT")}
                        className="px-2.5 py-1 rounded text-xs font-semibold bg-white border border-amber-300 text-amber-900 shadow-2xs hover:bg-amber-100/50"
                      >
                        Switch to Direct MP4
                      </button>
                    </div>
                  </div>
                )}

                {/* Video Error Fallback or Interactive Canvas Mode */}
                {(playerMode === "CANVAS" || hasVideoError) && (
                  <div className="space-y-4">
                    {hasVideoError && (
                      <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 rounded-lg border border-rose-200 dark:border-rose-900 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-900 dark:text-rose-200">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>Video playback encountered a network/blocker restriction. Interactive walkthrough canvas engaged so you are never blocked.</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setHasVideoError(false);
                              setVideoReloadKey((k) => k + 1);
                              setPlayerMode("DIRECT");
                            }}
                            className="px-2.5 py-1 rounded text-xs font-semibold bg-white border border-rose-300 text-rose-800 hover:bg-rose-100/50"
                          >
                            Retry Stream
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setHasVideoError(false);
                              setPlayerMode("EMBED");
                            }}
                            className="px-2.5 py-1 rounded text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700"
                          >
                            Try YouTube
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Interactive Video Walkthrough Canvas */}
                    <div className="card-paper p-6 space-y-5 bg-gradient-to-br from-white via-surface-subtle to-amber-50/20 border-2 border-amber-200 dark:border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-3">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                          <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                            Interactive Video Walkthrough Canvas
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setCanvasAutoPlay(!canvasAutoPlay)}
                            className={`px-3 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                              canvasAutoPlay
                                ? "bg-amber-600 text-white"
                                : "bg-white border border-border text-ink hover:bg-surface"
                            }`}
                          >
                            {canvasAutoPlay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                            <span>{canvasAutoPlay ? "Pause Auto-Advance" : "Auto-Advance"}</span>
                          </button>
                        </div>
                      </div>

                      {/* Timeline Steps */}
                      <div className="grid grid-cols-4 gap-2">
                        {WALKTHROUGH_SLIDES.map((slide, i) => (
                          <button
                            key={slide.step}
                            type="button"
                            onClick={() => setCanvasStep(i)}
                            className={`p-2 text-left rounded-lg border transition-all ${
                              canvasStep === i
                                ? "bg-amber-50 dark:bg-amber-950/40 border-amber-400 font-semibold shadow-2xs"
                                : "bg-surface-subtle border-border hover:bg-white"
                            }`}
                          >
                            <span className="text-[10px] font-mono text-ink-muted block">{slide.pillar}</span>
                            <span className="text-xs text-ink truncate block mt-0.5">{slide.badge}</span>
                          </button>
                        ))}
                      </div>

                      {/* Active Canvas Slide Card */}
                      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-border space-y-4 shadow-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold">
                            {currentSlide.pillar} · {currentSlide.persona}
                          </span>
                          <span className="text-xs font-mono text-ink-muted">
                            Slide {canvasStep + 1} of {WALKTHROUGH_SLIDES.length}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-lg font-bold tracking-tight text-ink">
                            {currentSlide.title}
                          </h3>
                          <p className="text-xs text-rose-700 dark:text-rose-400 mt-1 font-mono">
                            Target Crisis: {currentSlide.problem}
                          </p>
                        </div>

                        {/* Spoken Verbatim Quote Box */}
                        <div className="p-4 rounded-lg bg-surface-subtle border-l-4 border-amber-500 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-ink-muted uppercase">
                            <Volume2 className="w-3.5 h-3.5 text-amber-600" />
                            <span>Executive Delivery (Spoken Script)</span>
                          </div>
                          <p className="text-sm italic text-ink leading-relaxed">
                            {currentSlide.verbatim}
                          </p>
                        </div>

                        {/* Core Pillars */}
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[11px] font-mono uppercase tracking-wider text-ink-muted font-bold block">
                            Key Evaluation Takeaways:
                          </span>
                          <ul className="grid grid-cols-1 md:grid-cols-3 gap-2">
                            {currentSlide.keyPoints.map((point, idx) => (
                              <li
                                key={idx}
                                className="p-2.5 rounded bg-surface-subtle text-xs text-ink leading-snug border border-border-subtle"
                              >
                                {point}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Slide Controls & Complete Button */}
                      <div className="flex items-center justify-between pt-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={canvasStep === 0}
                            onClick={() => setCanvasStep((s) => Math.max(0, s - 1))}
                            className="px-3 py-1.5 rounded text-xs font-semibold border border-border bg-white hover:bg-surface text-ink disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" /> Previous
                          </button>
                          <button
                            type="button"
                            disabled={canvasStep === WALKTHROUGH_SLIDES.length - 1}
                            onClick={() => setCanvasStep((s) => Math.min(WALKTHROUGH_SLIDES.length - 1, s + 1))}
                            className="px-3 py-1.5 rounded text-xs font-semibold border border-border bg-white hover:bg-surface text-ink disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1"
                          >
                            Next <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => sendProgressUpdate(activeLesson.id, activeLesson.durationSec || 180, "COMPLETED")}
                          className="px-4 py-2 rounded text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs flex items-center gap-1.5 transition-transform active:scale-95"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Mark Walkthrough Complete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 2. PDF TYPE */}
            {activeLesson?.type === "PDF" && (
              <div className="space-y-4">
                {activeLesson.urlOrFileKey ? (
                  <div className="space-y-3">
                    <div className="flex justify-end gap-2">
                      <a
                        href={activeLesson.urlOrFileKey}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 text-xs font-semibold rounded border border-border bg-white hover:bg-surface-subtle text-ink flex items-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Open in New Tab
                      </a>
                      <a
                        href={activeLesson.urlOrFileKey}
                        download
                        className="px-3 py-1.5 text-xs font-semibold rounded border border-border bg-white hover:bg-surface-subtle text-ink flex items-center gap-1.5 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" /> Download PDF
                      </a>
                    </div>
                    <div className="w-full h-[650px] rounded-lg overflow-hidden border border-border bg-surface-subtle">
                      <iframe
                        src={`${activeLesson.urlOrFileKey}#toolbar=1&navpanes=0`}
                        className="w-full h-full border-none"
                        title={activeLesson.title}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-10 bg-surface-subtle border border-border rounded-lg text-center space-y-3">
                    <FileText className="w-12 h-12 mx-auto text-ink-faint" />
                    <h3 className="text-base font-semibold text-ink">
                      {activeLesson.title}
                    </h3>
                    <p className="text-xs text-ink-muted max-w-md mx-auto">
                      Please review the attached training documentation. Click &ldquo;Mark as Completed&rdquo; once you have reviewed the material.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* 3. TEXT / RICH TEXT TYPE */}
            {activeLesson?.type === "TEXT" && (
              <article className="prose prose-slate max-w-none text-ink text-sm leading-relaxed space-y-4">
                {activeLesson.content ? (
                  <div
                    dangerouslySetInnerHTML={{ __html: activeLesson.content }}
                    className="prose-headings:font-sans prose-headings:font-bold prose-headings:tracking-tight prose-headings:text-ink prose-a:text-primary space-y-4"
                  />
                ) : (
                  <div className="p-8 bg-surface-subtle border border-border rounded-lg text-center text-ink-muted">
                    <BookOpen className="w-10 h-10 mx-auto mb-2 text-ink-faint" />
                    <p className="text-sm">Reading content for this lesson is being finalized.</p>
                  </div>
                )}
              </article>
            )}
          </div>

          {/* Interactive Pitch Practice Studio for Module 3 / Pitch Lessons */}
          {(() => {
            const isPitchPracticeEligible =
              module.category === "PITCH" ||
              module.category === "PITCH_PRACTICE" ||
              module.title.toLowerCase().includes("vocal") ||
              module.title.toLowerCase().includes("pitch") ||
              activeLesson?.title.toLowerCase().includes("practice") ||
              activeLesson?.title.toLowerCase().includes("criteria") ||
              activeLesson?.title.toLowerCase().includes("pitch") ||
              activeLesson?.title.toLowerCase().includes("studio");

            if (!isPitchPracticeEligible) return null;

            return (
              <div className="pt-4 border-t border-border-subtle">
                <PracticePitchStudio tokens={tokens} />
              </div>
            );
          })()}

          {/* Navigation Controls (Free navigation, previous / next) */}
          <div className="pt-6 border-t border-border-subtle flex items-center justify-between">
            {hasPrevious ? (
              <button
                onClick={() => selectLesson(lessonsState[activeIndex - 1])}
                className="px-4 py-2 rounded text-xs font-semibold border border-border bg-white hover:bg-surface-subtle text-ink flex items-center gap-1.5 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous Lesson</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-3">
              {activeLesson?.progress.status !== "COMPLETED" && (
                <button
                  onClick={handleMarkComplete}
                  className="px-4 py-2 rounded text-xs font-semibold border transition-all flex items-center gap-1.5"
                  style={{
                    backgroundColor: tokens.primaryLight,
                    borderColor: tokens.primary,
                    color: tokens.primary,
                  }}
                >
                  <Check className="w-4 h-4" /> Mark as Completed
                </button>
              )}

              {hasNext ? (
                <button
                  onClick={() => selectLesson(lessonsState[activeIndex + 1])}
                  className="px-5 py-2 rounded text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-transform active:scale-95"
                  style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
                >
                  <span>Next Lesson</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <Link
                  href={`/c/${slug}/dashboard`}
                  className="px-5 py-2 rounded text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-transform active:scale-95"
                  style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
                >
                  <span>Finish Module</span>
                  <Check className="w-4 h-4" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
