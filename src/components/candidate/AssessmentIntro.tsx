"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Clock,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Lock,
  ArrowRight,
  Loader2,
  FileText,
  Volume2,
  Check,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

export interface AssessmentIntroProps {
  slug: string;
  assessment: {
    id: string;
    title: string;
    instructions?: string | null;
    passMark: number;
    maxAttempts: number;
    timeLimitSec?: number | null;
    drawConfig: {
      mcqCount?: number;
      writtenCount?: number;
      audioCount?: number;
    };
    totalBankQuestions: {
      mcq: number;
      multi: number;
      written: number;
      audio: number;
      total: number;
    };
    userStats?: {
      totalAttemptsAllowed: number;
      completedAttemptsCount: number;
      attemptsRemaining: number;
      hasPassed: boolean;
      isLocked: boolean;
      bestScore: number | null;
      inProgressAttemptId: string | null;
      attemptsHistory: Array<{
        id: string;
        number: number;
        status: string;
        startedAt: string;
        submittedAt?: string | null;
        scorePct?: number | null;
        passed: boolean;
        durationSec?: number | null;
      }>;
    } | null;
  };
  jobTrackName?: string | null;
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

export function AssessmentIntro({
  slug,
  assessment,
  jobTrackName,
  tokens,
}: AssessmentIntroProps) {
  const router = useRouter();
  const [isStarting, setIsStarting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stats = assessment.userStats;
  const hasPassed = stats?.hasPassed ?? false;
  const isLocked = stats?.isLocked ?? false;
  const inProgressId = stats?.inProgressAttemptId;
  const attemptsRemaining = stats?.attemptsRemaining ?? assessment.maxAttempts;

  const handleStartOrResume = async () => {
    try {
      setIsStarting(true);
      setErrorMsg(null);

      const res = await fetch(`/api/assessments/${assessment.id}/attempt`, {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to start assessment attempt");
      }

      const { attempt } = await res.json();
      router.push(`/c/${slug}/assessment/${attempt.id}`);
    } catch (err: any) {
      console.error("Start attempt error:", err);
      setErrorMsg(err.message || "Failed to launch attempt.");
      setIsStarting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Assessment Header */}
      <div className="card-paper p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded shadow-2xs"
              style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
            >
              Qualification Assessment
            </span>
            <span className="text-xs font-mono text-ink-muted">
              {jobTrackName || "General Track"}
            </span>
          </div>

          {/* Status Badge */}
          {hasPassed ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              Passed ({stats?.bestScore}%)
            </span>
          ) : isLocked ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-red-50 text-red-800 border border-red-200">
              <Lock className="w-3.5 h-3.5 text-red-600" />
              Locked (5/5 Used)
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold"
              style={{ backgroundColor: tokens.accentLight, color: tokens.accentHover }}
            >
              <Clock className="w-3.5 h-3.5" />
              {attemptsRemaining} {attemptsRemaining === 1 ? "Attempt" : "Attempts"} Remaining
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink leading-tight">
          {assessment.title}
        </h1>

        <p className="text-sm text-ink-muted leading-relaxed">
          {assessment.instructions ||
            "This final evaluation assesses your readiness across architectural concepts, code conventions, enterprise standards, and spoken client presentation."}
        </p>

        {/* Highlight Criteria Box */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-border-subtle">
          <div className="p-3 rounded bg-surface-subtle border border-border-subtle">
            <span className="text-[10px] font-mono text-ink-muted uppercase block">
              Passing Mark
            </span>
            <span className="text-base font-bold text-ink font-mono">
              {assessment.passMark}%
            </span>
          </div>

          <div className="p-3 rounded bg-surface-subtle border border-border-subtle">
            <span className="text-[10px] font-mono text-ink-muted uppercase block">
              Max Attempts
            </span>
            <span className="text-base font-bold text-ink font-mono">
              {assessment.maxAttempts} Attempts
            </span>
          </div>

          <div className="p-3 rounded bg-surface-subtle border border-border-subtle">
            <span className="text-[10px] font-mono text-ink-muted uppercase block">
              Time Limit
            </span>
            <span className="text-base font-bold text-ink font-mono">
              {assessment.timeLimitSec
                ? `${Math.round(assessment.timeLimitSec / 60)} Minutes`
                : "Unlimited"}
            </span>
          </div>

          <div className="p-3 rounded bg-surface-subtle border border-border-subtle">
            <span className="text-[10px] font-mono text-ink-muted uppercase block">
              Evaluation
            </span>
            <span className="text-base font-bold text-ink font-mono">
              Instant & AI
            </span>
          </div>
        </div>
      </div>

      {/* Rules & Examination Structure */}
      <div className="card-paper p-6 sm:p-8 space-y-6">
        <h2 className="text-lg font-bold tracking-tight text-ink">
          Assignment Structure &amp; The ApexCloud AI Product Brief
        </h2>

        {/* Product & Persona Brief Box */}
        <div className="p-4 rounded-lg bg-surface-subtle border border-border space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-primary">
              Mission Context: ApexCloud AI Pitch
            </span>
            <span className="text-[11px] font-mono text-ink-muted">
              Target: Sarah Jenkins, VP of Engineering
            </span>
          </div>
          <p className="text-xs text-ink leading-relaxed">
            <strong>The Scenario:</strong> You are an Enterprise Product Marketing Specialist meeting Sarah Jenkins, VP of Engineering at Global FinTech Corp. Her 180-person engineering team is suffering from alert fatigue (4,000+ alerts/week) and downtime costs of $300,000/hour.
          </p>
          <p className="text-xs text-ink-muted leading-relaxed">
            <strong>Your Goal:</strong> Deliver a structured 90-second spoken pitch introducing ApexCloud AI’s autonomous Kubernetes telemetry engine, cite our 40% Sev-1 incident reduction proof, and secure a 15-minute architectural demonstration.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded border border-border space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Section 1: Objective MCQs</span>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              Foundational questions on executive hooks, 130–160 WPM cadence, and 4-pillar pitch architecture.
            </p>
          </div>

          <div className="p-4 rounded border border-border space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <FileText className="w-4 h-4 text-emerald-600" />
              <span>Section 2: Written Pitch Script</span>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              Draft your complete 90-second pitch outline evaluated by Google Gemini against our rubric.
            </p>
          </div>

          <div className="p-4 rounded border border-border space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <Volume2 className="w-4 h-4 text-emerald-600" />
              <span>Section 3: 90s Spoken Pitch</span>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              Record your spoken delivery directly in the browser. Gemini grades all 9 criteria (clarity, tone, cadence, fillers).
            </p>
          </div>
        </div>

        <ul className="text-xs text-ink-muted space-y-2 list-disc list-inside">
          <li>Every attempt draws a unique randomized question set with shuffled answer choices.</li>
          <li>Your progress is continuously autosaved in real-time.</li>
          <li>A minimum score of <strong>{assessment.passMark}%</strong> is required to pass and unlock subsequent onboarding steps.</li>
          <li>If all {assessment.maxAttempts || 5} attempts are exhausted without passing, your test is locked and requires HR manager review.</li>
        </ul>

        {errorMsg && (
          <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Action Button Row */}
        <div className="pt-4 border-t border-border-subtle flex flex-wrap items-center justify-between gap-4">
          <Link
            href={`/c/${slug}/dashboard`}
            className="text-xs font-semibold text-ink-muted hover:text-ink"
          >
            ← Return to Dashboard
          </Link>

          {isLocked ? (
            <div className="text-right">
              <span className="text-xs font-bold text-red-700 block">
                Attempts Exhausted (5/5)
              </span>
              <span className="text-[11px] text-ink-muted">
                Please contact your HR administrator for an attempt reset.
              </span>
            </div>
          ) : hasPassed ? (
            <div className="flex items-center gap-3">
              <span className="text-xs text-emerald-700 font-semibold">
                You have passed this assessment!
              </span>
              <button
                type="button"
                onClick={handleStartOrResume}
                disabled={isStarting}
                className="px-5 py-2.5 rounded text-xs font-semibold flex items-center gap-2 shadow-xs transition-transform active:scale-95 disabled:opacity-50"
                style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
              >
                {isStarting ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                <span>Review Assessment</span>
              </button>
            </div>
          ) : inProgressId ? (
            <button
              type="button"
              onClick={handleStartOrResume}
              disabled={isStarting}
              className="px-6 py-2.5 rounded text-xs font-bold flex items-center gap-2 shadow-xs transition-transform active:scale-95 disabled:opacity-50"
              style={{ backgroundColor: tokens.accent, color: "#FFFFFF" }}
            >
              {isStarting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ChevronRight className="w-4 h-4" />}
              <span>Resume Active Attempt</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStartOrResume}
              disabled={isStarting}
              className="px-6 py-2.5 rounded text-xs font-bold flex items-center gap-2 shadow-xs transition-transform active:scale-95 disabled:opacity-50"
              style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
            >
              {isStarting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              <span>Start Assessment</span>
            </button>
          )}
        </div>
      </div>

      {/* Attempts History */}
      {stats?.attemptsHistory && stats.attemptsHistory.length > 0 && (
        <div className="card-paper overflow-hidden">
          <div className="p-4 bg-surface-subtle border-b border-border flex items-center justify-between">
            <h3 className="text-xs font-mono uppercase font-semibold text-ink-muted">
              Attempt History ({stats.attemptsHistory.length} of {assessment.maxAttempts})
            </h3>
            {stats.bestScore !== null && (
              <span className="text-xs font-mono text-ink">
                Best Score: <strong className="text-emerald-700">{stats.bestScore}%</strong>
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left table-dense">
              <thead>
                <tr>
                  <th>Attempt</th>
                  <th>Date</th>
                  <th>Duration</th>
                  <th>Score</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {stats.attemptsHistory.map((att) => {
                  const dateStr = new Date(att.startedAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  const durationMins = att.durationSec ? `${Math.round(att.durationSec / 60)} min` : "—";

                  return (
                    <tr key={att.id}>
                      <td className="font-mono font-bold">#{att.number}</td>
                      <td className="text-ink-muted text-xs">{dateStr}</td>
                      <td className="font-mono text-xs">{durationMins}</td>
                      <td className="font-mono font-bold">
                        {att.scorePct !== null ? `${att.scorePct}%` : "In Progress"}
                      </td>
                      <td>
                        {att.passed ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            PASSED
                          </span>
                        ) : att.status === "GRADED" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            NOT CLEARED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-800 border border-blue-200">
                            IN PROGRESS
                          </span>
                        )}
                      </td>
                      <td className="text-right">
                        {att.status === "GRADED" ? (
                          <Link
                            href={`/c/${slug}/assessment/${att.id}/result`}
                            className="text-xs font-semibold underline hover:no-underline"
                            style={{ color: tokens.primary }}
                          >
                            View Result
                          </Link>
                        ) : (
                          <Link
                            href={`/c/${slug}/assessment/${att.id}`}
                            className="text-xs font-semibold underline hover:no-underline"
                            style={{ color: tokens.accentHover }}
                          >
                            Resume
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
