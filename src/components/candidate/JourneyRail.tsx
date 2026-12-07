"use client";

import React from "react";
import Link from "next/link";
import { Check, Clock, Lock, ChevronRight, FileText, Award, BookOpen } from "lucide-react";

export interface JourneyRailProps {
  slug: string;
  modulesProgress: {
    total: number;
    completed: number;
    percent: number;
  };
  assessmentProgress: {
    hasPassed: boolean;
    attemptsCount: number;
    maxAttempts: number;
    bestScore: number | null;
    isLocked: boolean;
  };
  documentsProgress: {
    uploadedCount: number;
    requiredCount: number;
  };
  offerLetterProgress: {
    isAvailable: boolean;
    isAcknowledged: boolean;
  };
  tokens: {
    primary: string;
    primaryFg: string;
    primaryLight: string;
    accent: string;
    accentHover: string;
    accentLight: string;
  };
}

export function JourneyRail({
  slug,
  modulesProgress,
  assessmentProgress,
  documentsProgress,
  offerLetterProgress,
  tokens,
}: JourneyRailProps) {
  // Determine statuses
  const isModulesCompleted = modulesProgress.total > 0 && modulesProgress.completed === modulesProgress.total;
  const isAssessmentCompleted = assessmentProgress.hasPassed;
  const isDocsCompleted = documentsProgress.requiredCount > 0 && documentsProgress.uploadedCount >= documentsProgress.requiredCount;
  const isOfferCompleted = offerLetterProgress.isAcknowledged;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold tracking-tight text-ink">Your Onboarding Journey</h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Complete role training, pass your assessment, upload compliance documents, and access your offer letter.
          </p>
        </div>
        <span className="text-xs font-mono text-ink-muted hidden sm:inline-block">
          {isOfferCompleted
            ? "Completed"
            : isDocsCompleted
            ? "Step 4 of 4"
            : isAssessmentCompleted
            ? "Step 3 of 4"
            : "Step 1 & 2 In Progress"}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Step 1: Training Modules */}
        <div
          className={`card-paper p-5 relative overflow-hidden border-l-4 transition-all ${
            isModulesCompleted ? "border-emerald-500" : "border-ink-faint"
          }`}
          style={{ borderLeftColor: isModulesCompleted ? "#10B981" : tokens.primary }}
        >
          <div className="flex items-center justify-between mb-3">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                isModulesCompleted
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-surface-subtle text-ink"
              }`}
            >
              {isModulesCompleted ? <Check className="w-4 h-4" /> : "1"}
            </span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                isModulesCompleted
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-surface-subtle text-ink-muted border border-border"
              }`}
            >
              {isModulesCompleted ? "COMPLETED" : `${modulesProgress.percent}% DONE`}
            </span>
          </div>

          <h4 className="text-sm font-semibold text-ink flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-ink-muted" />
            Training Material
          </h4>
          <p className="text-xs text-ink-muted mt-1 leading-relaxed">
            {modulesProgress.completed} of {modulesProgress.total} modules finished.
          </p>

          <div className="mt-4 pt-3 border-t border-border-subtle flex justify-between items-center text-xs">
            <span className="font-mono font-bold text-primary dark:text-emerald-400">
              {modulesProgress.percent}%
            </span>
            <Link
              href={`/c/${slug}/dashboard`}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-0.5"
            >
              <span>{isModulesCompleted ? "Review" : "Continue"}</span>
              <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Step 2: Final Assessment */}
        <div
          className={`card-paper p-5 relative overflow-hidden transition-all border-2 ${
            isAssessmentCompleted
              ? "border-emerald-500"
              : "border-border hover:border-ink-muted"
          }`}
          style={!isAssessmentCompleted ? { borderColor: tokens.accent } : {}}
        >
          <div className="flex items-center justify-between mb-3">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                isAssessmentCompleted
                  ? "bg-emerald-100 text-emerald-800"
                  : ""
              }`}
              style={
                !isAssessmentCompleted
                  ? { backgroundColor: tokens.accentLight, color: tokens.accentHover }
                  : {}
              }
            >
              {isAssessmentCompleted ? <Check className="w-4 h-4" /> : "2"}
            </span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                isAssessmentCompleted
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : ""
              }`}
              style={
                !isAssessmentCompleted
                  ? { backgroundColor: tokens.accentLight, color: tokens.accentHover }
                  : {}
              }
            >
              {isAssessmentCompleted
                ? "PASSED"
                : assessmentProgress.isLocked
                ? "LOCKED"
                : "REQUIRED"}
            </span>
          </div>

          <h4 className="text-sm font-semibold text-ink flex items-center gap-1.5">
            <Award className="w-4 h-4 text-ink-muted" />
            Final Assessment
          </h4>
          <p className="text-xs text-ink-muted mt-1 leading-relaxed">
            MCQ, Written &amp; Audio pitch. 85% threshold required to qualify.
          </p>

          <div className="mt-4 pt-3 border-t border-border-subtle flex justify-between items-center text-xs">
            <span className="text-ink-muted">
              {isAssessmentCompleted
                ? `Cleared (${assessmentProgress.bestScore}%)`
                : `${assessmentProgress.maxAttempts - assessmentProgress.attemptsCount} attempts left`}
            </span>
            <Link
              href={`/c/${slug}/assessment`}
              className="font-semibold underline hover:no-underline flex items-center gap-0.5"
              style={{ color: tokens.accentHover }}
            >
              {isAssessmentCompleted ? "Review" : "Take Test"} <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Step 3: Document Verification */}
        <div className="card-paper p-5 relative overflow-hidden transition-all">
          <div className="flex items-center justify-between mb-3">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                isDocsCompleted
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-surface-subtle text-ink-muted"
              }`}
            >
              {isDocsCompleted ? <Check className="w-4 h-4" /> : "3"}
            </span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                isDocsCompleted
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-surface-subtle text-ink-muted"
              }`}
            >
              {isDocsCompleted ? "VERIFIED" : "PENDING"}
            </span>
          </div>

          <h4 className="text-sm font-semibold text-ink flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-ink-muted" />
            Document Uploads
          </h4>
          <p className="text-xs text-ink-muted mt-1 leading-relaxed">
            Upload PAN, Aadhaar, marks cards &amp; address proofs for compliance.
          </p>

          <div className="mt-4 pt-3 border-t border-border-subtle flex justify-between items-center text-xs">
            <span className="text-ink-muted font-mono">
              {documentsProgress.uploadedCount} of {documentsProgress.requiredCount} uploaded
            </span>
            <Link
              href={`/c/${slug}/documents`}
              className="font-semibold text-primary hover:underline flex items-center gap-0.5 text-xs"
            >
              <span>Upload</span>
              <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Step 4: Offer Letter */}
        <div className="card-paper p-5 relative overflow-hidden transition-all opacity-85">
          <div className="flex items-center justify-between mb-3">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                isOfferCompleted
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-surface-subtle text-ink-muted"
              }`}
            >
              {isOfferCompleted ? <Check className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
            </span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                isOfferCompleted
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-surface-subtle text-ink-muted"
              }`}
            >
              {isOfferCompleted ? "ACCEPTED" : offerLetterProgress.isAvailable ? "READY" : "LOCKED"}
            </span>
          </div>

          <h4 className="text-sm font-semibold text-ink">Offer Letter</h4>
          <p className="text-xs text-ink-muted mt-1 leading-relaxed">
            Delivered upon assessment clearance and document verification.
          </p>

          <div className="mt-4 pt-3 border-t border-border-subtle flex justify-between items-center text-xs">
            <span className="text-ink-muted text-[11px]">{offerLetterProgress.isAvailable ? "Ready to view" : "Awaiting completion"}</span>
            <Link
              href={`/c/${slug}/offer`}
              className="font-semibold text-primary hover:underline flex items-center gap-0.5 text-xs"
            >
              <span>View</span>
              <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
