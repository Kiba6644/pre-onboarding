"use client";

import React, { useState } from "react";
import {
  Volume2,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  Copy,
  Check,
  Edit3,
  Sparkles,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  ShieldAlert,
  Save,
  X,
  Gauge,
  Sliders,
} from "lucide-react";

export interface SpeechCriterionData {
  score: number;
  rating: "EXCELLENT" | "GOOD" | "SATISFACTORY" | "NEEDS_IMPROVEMENT" | "POOR";
  observation: string;
  wordsPerMinute?: number;
  detectedFillerWords?: string[];
  fillerWordCount?: number;
}

export interface SpeechEvaluationData {
  transcript: string;
  score: number;
  maxScore: number;
  percentage: number;
  criteria: {
    contentClarity: SpeechCriterionData;
    structure: SpeechCriterionData;
    persuasiveness: SpeechCriterionData;
    tone: SpeechCriterionData;
    confidence: SpeechCriterionData;
    pace: SpeechCriterionData;
    pronunciation: SpeechCriterionData;
    fillerWords: SpeechCriterionData;
    relevanceToPrompt: SpeechCriterionData;
  };
  strengths: string[];
  improvements: string[];
  summary: string;
}

export interface WrittenCriterionData {
  criterion: string;
  score: number;
  maxScore: number;
  feedback: string;
}

export interface WrittenEvaluationData {
  score: number;
  maxScore: number;
  percentage: number;
  strengths: string[];
  improvements: string[];
  criteriaFeedback?: WrittenCriterionData[];
  overallFeedback: string;
}

export interface AIFeedbackCardProps {
  answerId: string;
  questionType: "AUDIO" | "WRITTEN" | "MCQ" | "MULTI" | string;
  questionPrompt?: string;
  score: number | null;
  maxScore: number;
  aiResult?: SpeechEvaluationData | WrittenEvaluationData | any;
  transcript?: string | null;
  audioUrl?: string | null;
  overriddenBy?: string | null;
  overrideReason?: string | null;
  isManager?: boolean;
  needsReview?: boolean;
  reviewReason?: string | null;
  onScoreUpdated?: (answerId: string, newScore: number) => void;
}

const CRITERIA_METADATA: Record<
  string,
  { label: string; description: string; icon: string }
> = {
  contentClarity: {
    label: "Content & Clarity",
    description: "Clarity of the message, key points, and core value proposition.",
    icon: "💬",
  },
  structure: {
    label: "Structure & Flow",
    description: "Opening hook, coherent arguments, and decisive call-to-action.",
    icon: "🏛️",
  },
  persuasiveness: {
    label: "Persuasiveness",
    description: "Compelling logic, emotional resonance, and audience connection.",
    icon: "🎯",
  },
  tone: {
    label: "Tone & Warmth",
    description: "Professional demeanor, vocal warmth, and energetic engagement.",
    icon: "🎵",
  },
  confidence: {
    label: "Vocal Confidence",
    description: "Steady vocal projection, assertiveness, and composure under pressure.",
    icon: "⚡",
  },
  pace: {
    label: "Pacing & Tempo",
    description: "Cadence, deliberate pauses, and conversational delivery rate.",
    icon: "⏱️",
  },
  pronunciation: {
    label: "Pronunciation & Enunciation",
    description: "Diction clarity, articulation, and intelligible pronunciation.",
    icon: "🗣️",
  },
  fillerWords: {
    label: "Filler Word Control",
    description: "Avoidance of crutch words (um, uh, like, you know).",
    icon: "🚫",
  },
  relevanceToPrompt: {
    label: "Prompt Adherence",
    description: "Faithful alignment with the scenario guidelines and assignment.",
    icon: "📌",
  },
};

function getRatingBadge(rating: string) {
  switch (rating) {
    case "EXCELLENT":
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
          Excellent
        </span>
      );
    case "GOOD":
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200">
          Good
        </span>
      );
    case "SATISFACTORY":
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
          Satisfactory
        </span>
      );
    case "NEEDS_IMPROVEMENT":
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-orange-50 text-orange-800 border border-orange-200">
          Needs Work
        </span>
      );
    case "POOR":
    default:
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200">
          Unsatisfactory
        </span>
      );
  }
}

export default function AIFeedbackCard({
  answerId,
  questionType,
  questionPrompt,
  score,
  maxScore,
  aiResult,
  transcript,
  audioUrl,
  overriddenBy,
  overrideReason,
  isManager = false,
  needsReview = false,
  reviewReason,
  onScoreUpdated,
}: AIFeedbackCardProps) {
  const [copied, setCopied] = useState(false);
  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [overrideScoreInput, setOverrideScoreInput] = useState<string>(
    score !== null ? String(score) : "0"
  );
  const [overrideReasonInput, setOverrideReasonInput] = useState("");
  const [overrideLoading, setOverrideLoading] = useState(false);
  const [overrideError, setOverrideError] = useState<string | null>(null);
  const [currentScore, setCurrentScore] = useState<number | null>(score);
  const [currentOverridden, setCurrentOverridden] = useState(Boolean(overriddenBy));
  const [currentReason, setCurrentReason] = useState(overrideReason);
  const [transcriptExpanded, setTranscriptExpanded] = useState(true);

  const isAudio = questionType === "AUDIO";
  const isWritten = questionType === "WRITTEN";

  // Parse aiResult if passed as string
  let parsedResult = aiResult;
  if (typeof aiResult === "string") {
    try {
      parsedResult = JSON.parse(aiResult);
    } catch {
      parsedResult = null;
    }
  }

  const effectiveTranscript = transcript || parsedResult?.transcript;

  const handleCopyTranscript = () => {
    if (effectiveTranscript) {
      navigator.clipboard.writeText(effectiveTranscript);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    setOverrideError(null);
    const num = parseFloat(overrideScoreInput);

    if (isNaN(num) || num < 0 || num > maxScore) {
      setOverrideError(`Score must be a number between 0 and ${maxScore}.`);
      return;
    }

    if (!overrideReasonInput.trim() || overrideReasonInput.trim().length < 3) {
      setOverrideError("Please provide an explanatory reason for overriding the score.");
      return;
    }

    setOverrideLoading(true);
    try {
      const res = await fetch("/api/grading/override", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answerId,
          newScore: num,
          reason: overrideReasonInput.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update score");
      }

      setCurrentScore(num);
      setCurrentOverridden(true);
      setCurrentReason(overrideReasonInput.trim());
      setShowOverrideModal(false);
      if (onScoreUpdated) {
        onScoreUpdated(answerId, num);
      }
    } catch (err: any) {
      setOverrideError(err.message || "Override failed");
    } finally {
      setOverrideLoading(false);
    }
  };

  const earnedPct =
    currentScore !== null && maxScore > 0
      ? Math.round((currentScore / maxScore) * 100)
      : null;

  return (
    <div className="card-paper p-6 mb-6 relative overflow-hidden transition-all duration-150">
      {/* Needs Review / Fallback Banner */}
      {needsReview && (
        <div className="mb-5 p-4 rounded-md bg-amber-50/80 border border-amber-200/80 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" />
          <div className="text-sm">
            <h4 className="font-semibold text-amber-900">Needs Manager Evaluation</h4>
            <p className="text-amber-800 mt-0.5">
              {reviewReason ||
                "This response could not be fully auto-graded and requires manual review."}
            </p>
          </div>
        </div>
      )}

      {/* Header: Type, Prompt, Score Badge */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[var(--color-border)]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-mono uppercase tracking-wider bg-[var(--color-surface-subtle)] text-[var(--color-ink-muted)] border border-[var(--color-border)]">
              {isAudio ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-amber-600" /> Speech Assessment
                </>
              ) : isWritten ? (
                <>
                  <MessageSquare className="w-3.5 h-3.5 text-teal-600" /> Written Response
                </>
              ) : (
                questionType
              )}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono text-[var(--color-primary)] bg-[var(--color-primary-light)]">
              <Sparkles className="w-3 h-3" /> Gemini Assessed
            </span>
            {currentOverridden && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200">
                <Edit3 className="w-3 h-3" /> Overridden by Manager
              </span>
            )}
          </div>
          {questionPrompt && (
            <h3 className="text-lg font-semibold tracking-tight text-[var(--color-ink)] mt-2">
              {questionPrompt}
            </h3>
          )}
        </div>

        {/* Score & Actions */}
        <div className="flex items-center gap-3 self-start">
          <div className="text-right">
            <div className="flex items-baseline justify-end gap-1 font-numeric">
              <span className="text-2xl font-bold text-[var(--color-ink)]">
                {currentScore !== null ? currentScore : "—"}
              </span>
              <span className="text-sm text-[var(--color-ink-faint)]">/ {maxScore}</span>
            </div>
            {earnedPct !== null && (
              <p
                className={`text-xs font-medium ${
                  earnedPct >= 85 ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {earnedPct}% awarded
              </p>
            )}
          </div>

          {isManager && (
            <button
              onClick={() => setShowOverrideModal(true)}
              className="px-2.5 py-1.5 rounded text-xs font-medium bg-[var(--color-surface-subtle)] hover:bg-[var(--color-border)] text-[var(--color-ink)] border border-[var(--color-border)] flex items-center gap-1.5 transition-colors"
              title="Override score manually"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Override</span>
            </button>
          )}
        </div>
      </div>

      {/* Override Note Callout */}
      {currentOverridden && currentReason && (
        <div className="my-4 px-3.5 py-2.5 rounded bg-purple-50/60 border border-purple-100 text-xs text-purple-900">
          <span className="font-semibold">Manager Override Reason:</span> {currentReason}
        </div>
      )}

      {/* AUDIO SECTION: Speech Player & Verbatim Transcript */}
      {isAudio && (
        <div className="mt-5 space-y-4">
          {audioUrl && (
            <div className="p-3 bg-[var(--color-surface-subtle)] rounded border border-[var(--color-border)]">
              <p className="text-xs font-medium text-[var(--color-ink-muted)] mb-1 flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" /> Candidate Audio Recording
              </p>
              <audio controls className="w-full h-8" src={audioUrl}>
                Your browser does not support the audio element.
              </audio>
            </div>
          )}

          {effectiveTranscript && (
            <div className="card-paper-subtle p-4 rounded-md">
              <div className="flex items-center justify-between mb-2">
                <button
                  onClick={() => setTranscriptExpanded(!transcriptExpanded)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors uppercase tracking-wider"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Speech-to-Text Transcript</span>
                  {transcriptExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  onClick={handleCopyTranscript}
                  className="flex items-center gap-1 text-xs text-[var(--color-ink-faint)] hover:text-[var(--color-ink)] transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {transcriptExpanded && (
                <p className="text-sm leading-relaxed text-[var(--color-ink)] italic bg-white/70 p-3 rounded border border-[var(--color-border-subtle)] select-text">
                  &ldquo;{effectiveTranscript}&rdquo;
                </p>
              )}
            </div>
          )}

          {/* ALL 9 Speech Criteria Cards */}
          {parsedResult?.criteria && (
            <div className="mt-6">
              <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--color-ink-muted)] mb-3 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                Speech Rubric Analysis (9 Criteria)
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {Object.entries(parsedResult.criteria).map(([key, criterion]: [string, any]) => {
                  const meta = CRITERIA_METADATA[key] || {
                    label: key,
                    description: "",
                    icon: "•",
                  };
                  return (
                    <div
                      key={key}
                      className="p-3.5 rounded border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-medium text-[var(--color-ink)] flex items-center gap-1.5">
                            <span>{meta.icon}</span>
                            <span>{meta.label}</span>
                          </span>
                          {getRatingBadge(criterion.rating || "GOOD")}
                        </div>
                        <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed mt-1">
                          {criterion.observation}
                        </p>
                      </div>

                      {/* Criteria specific callouts */}
                      <div className="mt-3 pt-2 border-t border-[var(--color-border-subtle)] flex items-center justify-between text-[11px] text-[var(--color-ink-faint)]">
                        <span className="font-numeric">
                          Score: <strong className="text-[var(--color-ink)]">{criterion.score}</strong>/10
                        </span>

                        {key === "pace" && criterion.wordsPerMinute && (
                          <span className="flex items-center gap-1 font-numeric text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded">
                            <Gauge className="w-3 h-3" />
                            {criterion.wordsPerMinute} WPM
                          </span>
                        )}

                        {key === "fillerWords" &&
                          criterion.detectedFillerWords &&
                          criterion.detectedFillerWords.length > 0 && (
                            <div className="flex flex-wrap gap-1 max-w-[60%] justify-end">
                              {criterion.detectedFillerWords.slice(0, 3).map((w: string, idx: number) => (
                                <span
                                  key={idx}
                                  className="px-1 py-0.2 rounded bg-rose-50 text-rose-700 font-mono text-[10px]"
                                >
                                  &ldquo;{w}&rdquo;
                                </span>
                              ))}
                            </div>
                          )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* WRITTEN SECTION: Specific Criteria Feedback */}
      {isWritten && parsedResult?.criteriaFeedback && parsedResult.criteriaFeedback.length > 0 && (
        <div className="mt-5 space-y-2.5">
          <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--color-ink-muted)] mb-2">
            Rubric Criteria Breakdown
          </h4>
          <div className="divide-y divide-[var(--color-border-subtle)] rounded border border-[var(--color-border)] bg-[var(--color-surface)]">
            {parsedResult.criteriaFeedback.map((cf: WrittenCriterionData, idx: number) => (
              <div key={idx} className="p-3 text-sm flex items-start justify-between gap-4">
                <div>
                  <span className="font-medium text-[var(--color-ink)] block">
                    {cf.criterion}
                  </span>
                  <span className="text-xs text-[var(--color-ink-muted)] mt-0.5 block">
                    {cf.feedback}
                  </span>
                </div>
                <div className="text-right font-numeric flex-shrink-0">
                  <span className="font-semibold text-[var(--color-ink)]">{cf.score}</span>
                  <span className="text-xs text-[var(--color-ink-faint)]">/{cf.maxScore}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Strengths & Improvements Carousel/Columns */}
      {parsedResult && (parsedResult.strengths?.length > 0 || parsedResult.improvements?.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 pt-5 border-t border-[var(--color-border)]">
          {/* Strengths */}
          <div className="p-3.5 rounded bg-emerald-50/50 border border-emerald-100">
            <h5 className="text-xs font-semibold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5 mb-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Observed Strengths
            </h5>
            <ul className="space-y-1.5 text-xs text-emerald-950">
              {parsedResult.strengths.map((str: string, idx: number) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="text-emerald-500 font-bold">•</span>
                  <span>{str}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Actionable Improvements */}
          <div className="p-3.5 rounded bg-amber-50/50 border border-amber-100">
            <h5 className="text-xs font-semibold uppercase tracking-wider text-amber-900 flex items-center gap-1.5 mb-2">
              <Lightbulb className="w-4 h-4 text-amber-600" />
              Growth Opportunities
            </h5>
            <ul className="space-y-1.5 text-xs text-amber-950">
              {parsedResult.improvements.map((imp: string, idx: number) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="text-amber-500 font-bold">•</span>
                  <span>{imp}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Summary / Overall Feedback */}
      {(parsedResult?.summary || parsedResult?.overallFeedback) && (
        <div className="mt-4 p-3.5 rounded bg-[var(--color-surface-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-ink-muted)] leading-relaxed">
          <strong className="text-[var(--color-ink)] font-semibold">Executive Assessment: </strong>
          {parsedResult.summary || parsedResult.overallFeedback}
        </div>
      )}

      {/* Manager Override Modal Dialog */}
      {showOverrideModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card-paper max-w-md w-full p-6 shadow-xl relative animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border)] mb-4">
              <h3 className="text-lg font-bold tracking-tight text-[var(--color-ink)] flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[var(--color-primary)]" />
                Override Candidate Score
              </h3>
              <button
                onClick={() => setShowOverrideModal(false)}
                className="text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOverride} className="space-y-4">
              {overrideError && (
                <div className="p-3 rounded bg-rose-50 text-rose-800 text-xs border border-rose-200">
                  {overrideError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[var(--color-ink-muted)] mb-1">
                  New Awarded Score (0 to {maxScore})
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max={maxScore}
                  value={overrideScoreInput}
                  onChange={(e) => setOverrideScoreInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded border border-[var(--color-border)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] font-numeric"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-ink-muted)] mb-1">
                  Reason for Override <span className="text-rose-500">*</span>
                </label>
                <textarea
                  value={overrideReasonInput}
                  onChange={(e) => setOverrideReasonInput(e.target.value)}
                  rows={3}
                  placeholder="Explain why this score is being adjusted (logged to audit trail)..."
                  className="w-full px-3 py-2 text-sm rounded border border-[var(--color-border)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                  required
                />
                <p className="text-[11px] text-[var(--color-ink-faint)] mt-1">
                  This action is recorded in the immutable audit log with your account email.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setShowOverrideModal(false)}
                  className="px-3 py-1.5 text-xs font-medium rounded text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)]"
                  disabled={overrideLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={overrideLoading}
                  className="px-4 py-1.5 text-xs font-medium rounded bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)] flex items-center gap-1.5 disabled:opacity-50"
                >
                  {overrideLoading ? (
                    "Saving..."
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" /> Save Override
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
