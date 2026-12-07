"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Lock,
  RotateCcw,
  ArrowRight,
  BookOpen,
  Volume2,
  FileText,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { ConfettiTrigger } from "./ConfettiTrigger";
import { Card3D } from "@/components/common/Card3D";

export interface ResultQuestion {
  order: number;
  questionId: string;
  type: "MCQ" | "MULTI" | "WRITTEN" | "AUDIO";
  prompt: string;
  maxPoints: number;
  score: number | null;
  response: string | null;
  audioFileKey?: string | null;
  transcript?: string | null;
  correctAnswer?: string | null;
  explanation?: string | null;
  modelAnswer?: string | null;
  optionsWithCorrect?: Array<{ id: string; text: string; isCorrect: boolean }>;
  options?: Array<{ id: string; text: string }>;
  aiResult?: {
    score: number;
    maxScore: number;
    feedback: string;
    strengths: string[];
    areasForImprovement: string[];
  } | null;
}

export interface AssessmentResultData {
  id: string;
  number: number;
  assessmentTitle: string;
  passMark: number;
  scorePct: number | null;
  passed: boolean;
  durationSec?: number | null;
  submittedAt?: string | null;
  questions: ResultQuestion[];
}

export interface AssessmentResultViewProps {
  slug: string;
  attempt: AssessmentResultData;
  attemptsRemaining: number;
  isLocked: boolean;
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

export function AssessmentResultView({
  slug,
  attempt,
  attemptsRemaining,
  isLocked,
  tokens,
}: AssessmentResultViewProps) {
  const [activeTab, setActiveTab] = useState<"all" | "mcq" | "written" | "audio">("all");
  const [expandedQuestions, setExpandedQuestions] = useState<Record<string, boolean>>({});

  const toggleExpand = (qId: string) => {
    setExpandedQuestions((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const isPassed = attempt.passed;
  const score = attempt.scorePct ?? 0;
  const durationMins = attempt.durationSec ? Math.round(attempt.durationSec / 60) : 0;

  // Compute section totals
  let mcqEarned = 0, mcqMax = 0;
  let writtenEarned = 0, writtenMax = 0;
  let audioEarned = 0, audioMax = 0;

  attempt.questions.forEach((q) => {
    const pts = q.score || 0;
    const max = q.maxPoints || 1;
    if (q.type === "MCQ" || q.type === "MULTI") {
      mcqEarned += pts;
      mcqMax += max;
    } else if (q.type === "WRITTEN") {
      writtenEarned += pts;
      writtenMax += max;
    } else if (q.type === "AUDIO") {
      audioEarned += pts;
      audioMax += max;
    }
  });

  const filteredQuestions = attempt.questions.filter((q) => {
    if (activeTab === "all") return true;
    if (activeTab === "mcq") return q.type === "MCQ" || q.type === "MULTI";
    if (activeTab === "written") return q.type === "WRITTEN";
    if (activeTab === "audio") return q.type === "AUDIO";
    return true;
  });

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {isPassed && <ConfettiTrigger />}

      {/* Tone Banner & Large Serif Score Hero with 3D Depth */}
      <Card3D
        maxTilt={3}
        scale={1.01}
        className={`card-paper p-6 sm:p-8 space-y-6 border-2 shadow-md relative overflow-hidden ${
          isPassed
            ? "border-emerald-500 bg-emerald-50/20"
            : isLocked
            ? "border-red-400 bg-red-50/20"
            : "border-amber-400 bg-amber-50/20"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <span
              className={`text-[11px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded inline-flex items-center gap-1.5 ${
                isPassed
                  ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                  : isLocked
                  ? "bg-red-100 text-red-900 border border-red-300"
                  : "bg-amber-100 text-amber-900 border border-amber-300"
              }`}
            >
              {isPassed ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                  QUALIFIED & PASSED
                </>
              ) : isLocked ? (
                <>
                  <Lock className="w-3.5 h-3.5 text-red-700" />
                  ASSESSMENT LOCKED (0 ATTEMPTS REMAINING)
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-amber-700" />
                  ASSESSMENT NOT CLEARED
                </>
              )}
            </span>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink leading-tight pt-1">
              {isPassed
                ? "Congratulations! You have cleared your final assessment."
                : isLocked
                ? "Maximum attempts exhausted. Assessment is currently locked."
                : "Good attempt. You have remaining retake opportunities."}
            </h1>

            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
              {isPassed
                ? `You achieved an overall score of ${score}%, surpassing the ${attempt.passMark}% qualification mark. Your qualification has been recorded on your onboarding journey.`
                : isLocked
                ? `You achieved ${score}% (minimum required: ${attempt.passMark}%). You have exhausted all permitted attempts. Please reach out to your HR administrator or manager for a review and attempt reset.`
                : `You achieved ${score}%. The qualifying mark is ${attempt.passMark}%. You have ${attemptsRemaining} ${
                    attemptsRemaining === 1 ? "attempt" : "attempts"
                  } remaining. Review the AI feedback below before retaking.`}
            </p>
          </div>

          {/* Clean Metric Display */}
          <div className="text-right sm:text-center p-5 rounded-xl bg-surface border border-border shadow-xs shrink-0 min-w-[140px]">
            <span className="text-[10px] font-mono uppercase text-ink-muted tracking-wider block">
              Final Score
            </span>
            <div
              className="text-4xl sm:text-5xl font-bold tracking-tight my-1"
              style={{ color: isPassed ? "#059669" : isLocked ? "#DC2626" : "#D97706" }}
            >
              {score}%
            </div>
            <span className="text-xs font-mono text-ink-muted block">
              Pass mark: {attempt.passMark}%
            </span>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div className="pt-4 border-t border-border-subtle flex flex-wrap items-center justify-between gap-4">
          <Link
            href={`/c/${slug}/dashboard`}
            className="text-xs font-semibold text-ink-muted hover:text-ink flex items-center gap-1"
          >
            ← Return to Dashboard
          </Link>

          <div className="flex items-center gap-3">
            {!isPassed && !isLocked && (
              <Link
                href={`/c/${slug}/assessment`}
                className="px-5 py-2.5 rounded text-xs font-bold flex items-center gap-2 shadow-xs transition-transform active:scale-95"
                style={{ backgroundColor: tokens.accent, color: "#FFFFFF" }}
              >
                <RotateCcw className="w-4 h-4" />
                <span>Retake Assessment ({attemptsRemaining} Left)</span>
              </Link>
            )}

            {isPassed && (
              <Link
                href={`/c/${slug}/profile`}
                className="px-5 py-2.5 rounded text-xs font-bold flex items-center gap-2 shadow-xs transition-transform active:scale-95"
                style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
              >
                <span>Continue to Profile &amp; Journey</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </Card3D>

      {/* Section Breakdown Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* MCQ Breakdown */}
        <div className="card-paper p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span className="font-mono uppercase">Section 1: MCQs</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline justify-between pt-1">
            <span className="text-2xl font-bold text-ink font-mono">
              {mcqEarned} / {mcqMax}
            </span>
            <span className="text-xs font-mono font-bold text-ink-muted">
              {mcqMax > 0 ? Math.round((mcqEarned / mcqMax) * 100) : 0}%
            </span>
          </div>
          <p className="text-[11px] text-ink-muted">
            Objective concepts, domain knowledge & pitch fundamentals.
          </p>
        </div>

        {/* Written Breakdown */}
        <div className="card-paper p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span className="font-mono uppercase">Section 2: Written</span>
            <FileText className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline justify-between pt-1">
            <span className="text-2xl font-bold text-ink font-mono">
              {writtenEarned} / {writtenMax}
            </span>
            <span className="text-xs font-mono font-bold text-ink-muted">
              {writtenMax > 0 ? Math.round((writtenEarned / writtenMax) * 100) : 0}%
            </span>
          </div>
          <p className="text-[11px] text-ink-muted">
            Evaluated on value proposition structure & discovery technique.
          </p>
        </div>

        {/* Audio Breakdown */}
        <div className="card-paper p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span className="font-mono uppercase">Section 3: Audio Pitch</span>
            <Volume2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline justify-between pt-1">
            <span className="text-2xl font-bold text-ink font-mono">
              {audioEarned} / {audioMax}
            </span>
            <span className="text-xs font-mono font-bold text-ink-muted">
              {audioMax > 0 ? Math.round((audioEarned / audioMax) * 100) : 0}%
            </span>
          </div>
          <p className="text-[11px] text-ink-muted">
            Evaluated for tone, structure, pacing, and executive engagement.
          </p>
        </div>
      </div>

      {/* Detailed Question Review & AI Feedback */}
      <div className="card-paper overflow-hidden space-y-0">
        <div className="p-4 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-ink">
              Detailed Question Review & Rubric Evaluation
            </h3>
            <p className="text-xs text-ink-muted">
              Review your answers, correct selections, and comprehensive grading feedback.
            </p>
          </div>

          <div className="flex items-center gap-1 bg-surface p-1 rounded-lg border border-border text-xs">
            {[
              { id: "all", label: "All Questions" },
              { id: "mcq", label: "MCQ" },
              { id: "written", label: "Written" },
              { id: "audio", label: "Audio Pitch" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                  activeTab === tab.id
                    ? "bg-surface-subtle text-ink font-semibold shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-border-subtle">
          {filteredQuestions.map((q) => {
            const isCorrect = q.score !== null && q.score >= q.maxPoints;
            const isPartial = q.score !== null && q.score > 0 && q.score < q.maxPoints;
            const isExpanded = expandedQuestions[q.questionId] !== false; // default expanded

            return (
              <div key={q.questionId} className="p-6 space-y-4">
                <div
                  onClick={() => toggleExpand(q.questionId)}
                  className="flex items-start justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-subtle text-ink-muted font-semibold uppercase">
                        Q{q.order} · {q.type}
                      </span>

                      {q.score !== null ? (
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                            isCorrect
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : isPartial
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : "bg-red-50 text-red-800 border border-red-200"
                          }`}
                        >
                          {q.score} / {q.maxPoints} pts
                        </span>
                      ) : null}
                    </div>

                    <h4 className="text-sm sm:text-base font-semibold text-ink leading-snug">
                      {q.prompt}
                    </h4>
                  </div>

                  <button className="text-ink-muted hover:text-ink p-1">
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>

                {isExpanded && (
                  <div className="space-y-4 pt-2 text-xs">
                    {/* Candidate Response */}
                    <div className="p-3.5 rounded bg-surface-subtle border border-border-subtle space-y-1.5">
                      <span className="text-[10px] font-mono uppercase font-bold text-ink-muted">
                        Your Submission:
                      </span>
                      {q.type === "AUDIO" ? (
                        <div className="space-y-2">
                          {q.audioFileKey && (
                            <audio src={q.audioFileKey} controls className="h-9 w-full" />
                          )}
                          <p className="text-ink font-mono text-[11px]">
                            {q.response || "Audio recorded & uploaded for AI grading."}
                          </p>
                        </div>
                      ) : q.type === "MCQ" || q.type === "MULTI" ? (
                        <div className="space-y-1">
                          {(q.optionsWithCorrect || q.options || []).map((opt) => {
                            const isChosen =
                              q.response === opt.id ||
                              (q.response && q.response.includes(opt.id));
                            const isCorrectOpt =
                              (opt as any).isCorrect !== undefined
                                ? (opt as any).isCorrect
                                : q.optionsWithCorrect?.find((o) => o.id === opt.id)?.isCorrect;

                            return (
                              <div
                                key={opt.id}
                                className={`p-2.5 rounded-lg flex items-center justify-between text-xs transition-colors ${
                                  isChosen && isCorrectOpt
                                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 font-medium"
                                    : isChosen && !isCorrectOpt
                                    ? "bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-300 border border-red-300 dark:border-red-700 font-medium"
                                    : isCorrectOpt
                                    ? "bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300 border border-dashed border-emerald-300 dark:border-emerald-800"
                                    : "text-ink-muted"
                                }`}
                              >
                                <span>{opt.text}</span>
                                {isChosen && isCorrectOpt && (
                                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                                    ✓ Selected (Correct)
                                  </span>
                                )}
                                {isChosen && !isCorrectOpt && (
                                  <span className="font-bold text-red-700 dark:text-red-300">
                                    ✗ Selected (Incorrect)
                                  </span>
                                )}
                                {!isChosen && isCorrectOpt && (
                                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                    ★ Correct Choice
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-ink whitespace-pre-wrap leading-relaxed">
                          {q.response || <em className="text-ink-faint">No response recorded.</em>}
                        </p>
                      )}
                    </div>

                    {/* AI Feedback Box for WRITTEN / AUDIO */}
                    {q.aiResult && (
                      <div className="p-4 rounded-lg bg-emerald-50/40 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
                        <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-semibold">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>AI Assessor Evaluation & Feedback</span>
                        </div>

                        <p className="text-ink leading-relaxed">
                          {q.aiResult.feedback}
                        </p>

                        {q.aiResult.strengths?.length > 0 && (
                          <div className="space-y-1 pt-1">
                            <span className="text-[10px] font-mono uppercase font-bold text-emerald-800">
                              Strengths:
                            </span>
                            <ul className="list-disc list-inside text-emerald-900 space-y-0.5">
                              {q.aiResult.strengths.map((str, i) => (
                                <li key={i}>{str}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {q.aiResult.areasForImprovement?.length > 0 && (
                          <div className="space-y-1 pt-1">
                            <span className="text-[10px] font-mono uppercase font-bold text-amber-800">
                              Areas For Improvement:
                            </span>
                            <ul className="list-disc list-inside text-amber-900 space-y-0.5">
                              {q.aiResult.areasForImprovement.map((imp, i) => (
                                <li key={i}>{imp}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Model Answer & Explanation */}
                    {(q.explanation || q.modelAnswer) && (
                      <div className="p-3.5 rounded bg-surface-subtle border border-border-subtle space-y-1">
                        <span className="text-[10px] font-mono uppercase font-bold text-ink-muted">
                          Official Reference & Explanation:
                        </span>
                        <p className="text-ink-muted leading-relaxed">
                          {q.explanation || q.modelAnswer}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
