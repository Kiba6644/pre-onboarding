"use client";

import React from "react";
import Link from "next/link";
import { BookOpen, Video, FileText, ChevronRight, Check, Sparkles } from "lucide-react";
import { Card3D } from "@/components/common/Card3D";

export interface CurriculumModule {
  id: string;
  title: string;
  description: string;
  category: string;
  totalLessons: number;
  completedLessons: number;
  progressPct: number;
  totalDurationSec: number;
  lessons: Array<{
    id: string;
    title: string;
    type: string;
    progress: {
      status: string;
    };
  }>;
}

export interface CurriculumGridProps {
  slug: string;
  modules: CurriculumModule[];
  tokens: {
    primary: string;
    primaryFg: string;
    primaryLight: string;
    accent: string;
    accentLight: string;
  };
}

export function CurriculumGrid({ slug, modules, tokens }: CurriculumGridProps) {
  if (modules.length === 0) {
    return (
      <div className="card-paper p-8 text-center text-ink-muted">
        <BookOpen className="w-8 h-8 mx-auto mb-2 text-ink-faint" />
        <p className="text-sm">No training modules assigned yet.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {modules.map((mod) => {
          const isComplete = mod.progressPct === 100;
          const mins = Math.round(mod.totalDurationSec / 60);
          const durationLabel = mins > 0 ? `${mins} min read/watch` : "Self-paced";

          // Find first uncompleted lesson or first lesson
          const targetLesson =
            mod.lessons.find((l) => l.progress.status !== "COMPLETED") || mod.lessons[0];

          return (
            <Card3D
              key={mod.id}
              maxTilt={4}
              scale={1.015}
              className="card-paper p-5 flex flex-col justify-between hover:border-primary/40 hover:shadow-md transition-all group relative overflow-hidden"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-subtle text-ink-muted font-semibold uppercase group-hover:bg-primary-light group-hover:text-primary transition-colors">
                    {mod.category}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {mod.totalLessons} {mod.totalLessons === 1 ? "lesson" : "lessons"} · {durationLabel}
                  </span>
                </div>

                <h4 className="text-base font-semibold text-ink leading-snug group-hover:text-primary transition-colors">
                  {mod.title}
                </h4>

                <p className="text-xs text-ink-muted line-clamp-2 leading-relaxed">
                  {mod.description}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-border-subtle flex items-center justify-between gap-4">
                <div className="flex-1 space-y-1">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="text-ink-muted">{mod.completedLessons} of {mod.totalLessons} completed</span>
                    <span className="font-bold text-ink">{mod.progressPct}%</span>
                  </div>
                  <div className="h-1.5 bg-surface-subtle rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500 ease-out"
                      style={{
                        width: `${mod.progressPct}%`,
                        backgroundColor: isComplete ? "#10B981" : tokens.primary,
                        boxShadow: mod.progressPct > 0 ? "0 0 6px currentColor" : "none",
                      }}
                    />
                  </div>
                </div>

                <Link
                  href={`/c/${slug}/modules/${mod.id}${targetLesson ? `?lesson=${targetLesson.id}` : ""}`}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded border transition-all flex items-center gap-1 shrink-0 active:scale-95 ${
                    isComplete
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                      : mod.progressPct > 0
                      ? "bg-primary-light border-primary text-primary"
                      : "bg-surface border-border text-ink hover:bg-surface-subtle hover:border-ink-muted"
                  }`}
                >
                  {isComplete ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" /> Review
                    </>
                  ) : mod.progressPct > 0 ? (
                    <>Continue <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" /></>
                  ) : (
                    <>Start <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" /></>
                  )}
                </Link>
              </div>
            </Card3D>
          );
        })}
    </div>
  );
}
