"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, PlayCircle, FileText, BookOpen } from "lucide-react";
import { Card3D } from "@/components/common/Card3D";

export interface ContinueHeroProps {
  slug: string;
  module: {
    id: string;
    title: string;
    category: string;
  } | null;
  lesson: {
    id: string;
    title: string;
    type: string;
    sortOrder: number;
    durationSec?: number | null;
    progress?: {
      status: string;
      positionSec: number;
    } | null;
  } | null;
  totalLessonsInModule?: number;
  tokens: {
    primary: string;
    primaryFg: string;
    primaryLight: string;
  };
}

export function ContinueHero({
  slug,
  module,
  lesson,
  totalLessonsInModule = 1,
  tokens,
}: ContinueHeroProps) {
  if (!module || !lesson) return null;

  const isVideo = lesson.type === "VIDEO";
  const posSec = lesson.progress?.positionSec || 0;
  const mins = Math.floor(posSec / 60);
  const secs = Math.floor(posSec % 60).toString().padStart(2, "0");
  const timeFormatted = `${mins}:${secs}`;

  return (
    <Card3D
      maxTilt={3}
      scale={1.01}
      className="p-6 rounded-lg border border-border shadow-xs flex flex-wrap items-center justify-between gap-6 transition-all group overflow-hidden relative bg-[var(--color-primary-light)]"
    >
      <div className="space-y-1.5 max-w-2xl">
        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-primary block">
          Resume
        </span>

        <h3 className="text-xl font-bold tracking-tight text-ink">
          {module.title}
        </h3>

        <div className="flex items-center gap-2 text-xs text-ink-muted">
          {isVideo ? (
            <PlayCircle className="w-3.5 h-3.5 text-ink" />
          ) : lesson.type === "PDF" ? (
            <FileText className="w-3.5 h-3.5 text-ink" />
          ) : (
            <BookOpen className="w-3.5 h-3.5 text-ink" />
          )}
          <span>
            Lesson {lesson.sortOrder + 1} of {totalLessonsInModule}: <strong className="text-ink">{lesson.title}</strong>
          </span>
          {isVideo && posSec > 0 && (
            <span>· Resumed at {timeFormatted}</span>
          )}
        </div>
      </div>

      <Link
        href={`/c/${slug}/modules/${module.id}?lesson=${lesson.id}`}
        className="px-5 py-2.5 rounded text-xs font-semibold flex items-center gap-2 shadow-xs transition-transform active:scale-95 group-hover:shadow-md"
        style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
      >
        Resume Lesson <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </Card3D>
  );
}
