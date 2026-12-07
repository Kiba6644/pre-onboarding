"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Loader2,
  Send,
  HelpCircle,
  Sparkles,
  Mic,
} from "lucide-react";
import { AudioPitchRecorder } from "./AudioPitchRecorder";
import { PracticePitchStudio } from "./PracticePitchStudio";
import { AudioQuestionPresentation } from "./AudioQuestionPresentation";

export interface RunnerQuestion {
  order: number;
  questionId: string;
  type: "MCQ" | "MULTI" | "WRITTEN" | "AUDIO";
  prompt: string;
  maxPoints: number;
  maxDurationSec?: number | null;
  options?: Array<{ id: string; text: string }>;
  response: string | null;
  audioFileKey?: string | null;
}

export interface RunnerAttempt {
  id: string;
  number: number;
  status: string;
  assessmentTitle: string;
  instructions?: string | null;
  passMark: number;
  timeLimitSec?: number | null;
  startedAt: string;
  questions: RunnerQuestion[];
}

export interface AssessmentRunnerProps {
  slug: string;
  attempt: RunnerAttempt;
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

export function AssessmentRunner({ slug, attempt, tokens }: AssessmentRunnerProps) {
  const router = useRouter();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { response: string | null; audioFileKey?: string | null }>>(
    () => {
      const initial: Record<string, { response: string | null; audioFileKey?: string | null }> = {};
      attempt.questions.forEach((q) => {
        initial[q.questionId] = {
          response: q.response,
          audioFileKey: q.audioFileKey,
        };
      });
      return initial;
    }
  );

  const [savingState, setSavingState] = useState<"SAVED" | "SAVING" | "ERROR">("SAVED");
  const [lastSavedTime, setLastSavedTime] = useState<Date>(new Date());
  const [timeAgoText, setTimeAgoText] = useState("just now");
  const [audioMode, setAudioMode] = useState<"live_call" | "recorded">("live_call");

  // Timer state
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(() => {
    if (!attempt.timeLimitSec) return null;
    const elapsedSec = Math.floor((Date.now() - new Date(attempt.startedAt).getTime()) / 1000);
    return Math.max(0, attempt.timeLimitSec - elapsedSec);
  });

  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const currentQuestion = attempt.questions[currentIndex];
  const totalQuestions = attempt.questions.length;

  // Debounced autosave ref
  const autosaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Time ago updater
  useEffect(() => {
    const interval = setInterval(() => {
      const diffSec = Math.floor((Date.now() - lastSavedTime.getTime()) / 1000);
      if (diffSec < 5) setTimeAgoText("just now");
      else if (diffSec < 60) setTimeAgoText(`${diffSec}s ago`);
      else setTimeAgoText(`${Math.floor(diffSec / 60)}m ago`);
    }, 3000);

    return () => clearInterval(interval);
  }, [lastSavedTime]);

  // Exam timer countdown
  useEffect(() => {
    if (secondsRemaining === null) return;

    if (secondsRemaining <= 0) {
      handleFinalSubmit();
      return;
    }

    const timer = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timer);
          handleFinalSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [secondsRemaining]);

  // Autosave API helper
  const triggerAutosave = async (questionId: string, response: string | null, audioFileKey?: string | null) => {
    try {
      setSavingState("SAVING");
      const res = await fetch(`/api/attempts/${attempt.id}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, response, audioFileKey }),
      });

      if (!res.ok) throw new Error("Autosave failed");

      setSavingState("SAVED");
      setLastSavedTime(new Date());
    } catch (err) {
      console.error("Autosave error:", err);
      setSavingState("ERROR");
    }
  };

  // Handle MCQ selection
  const handleSelectOption = (optId: string) => {
    const updated = { ...answers, [currentQuestion.questionId]: { response: optId } };
    setAnswers(updated);
    triggerAutosave(currentQuestion.questionId, optId);
  };

  // Handle MULTI selection
  const handleToggleMulti = (optId: string) => {
    const currentResp = answers[currentQuestion.questionId]?.response;
    let selected: string[] = [];
    try {
      if (currentResp) selected = JSON.parse(currentResp);
    } catch {
      selected = currentResp ? [currentResp] : [];
    }

    if (selected.includes(optId)) {
      selected = selected.filter((id) => id !== optId);
    } else {
      selected.push(optId);
    }

    const jsonStr = JSON.stringify(selected);
    const updated = { ...answers, [currentQuestion.questionId]: { response: jsonStr } };
    setAnswers(updated);
    triggerAutosave(currentQuestion.questionId, jsonStr);
  };

  // Handle Written response change with debounce
  const handleWrittenChange = (text: string) => {
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.questionId]: { response: text },
    }));

    if (autosaveTimeoutRef.current) clearTimeout(autosaveTimeoutRef.current);
    autosaveTimeoutRef.current = setTimeout(() => {
      triggerAutosave(currentQuestion.questionId, text);
    }, 800);
  };

  // Handle Audio pitch recorded
  const handleAudioSaved = (base64Audio: string) => {
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.questionId]: { response: "[AUDIO RECORDED]", audioFileKey: base64Audio },
    }));
    triggerAutosave(currentQuestion.questionId, "[AUDIO RECORDED]", base64Audio);
  };

  // Handle Live Call assessment completed
  const handleLiveCallCompleted = (result: { transcript: string; score: number; debrief: any }) => {
    const payload = JSON.stringify({
      method: "LIVE_CALL",
      transcript: result.transcript,
      score: result.score,
      debrief: result.debrief,
    });
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.questionId]: { response: payload },
    }));
    triggerAutosave(currentQuestion.questionId, payload);
  };

  // Submit test
  const handleFinalSubmit = async () => {
    try {
      setIsSubmitting(true);
      setSubmitError(null);

      const res = await fetch(`/api/attempts/${attempt.id}/submit`, {
        method: "POST",
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to submit assessment");
      }

      router.push(`/c/${slug}/assessment/${attempt.id}/result`);
    } catch (err: any) {
      console.error("Submission failed:", err);
      setSubmitError(err.message || "Failed to submit assessment. Please try again.");
      setIsSubmitting(false);
    }
  };

  // Determine answered count
  let answeredCount = 0;
  attempt.questions.forEach((q) => {
    const ans = answers[q.questionId];
    if (ans && ((ans.response && ans.response.trim().length > 0) || ans.audioFileKey)) {
      answeredCount++;
    }
  });
  const unansweredCount = totalQuestions - answeredCount;

  // Format timer
  const formatTimer = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  const isLowTime = secondsRemaining !== null && secondsRemaining <= 300; // <= 5 mins

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Sticky Header & Question Palette Navigation Bar */}
      <div className="sticky top-16 z-30 space-y-3 pb-2 pt-1 bg-[var(--color-bg)]/90 backdrop-blur-md transition-colors">
        <div className="card-paper p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              Role Examination · Attempt #{attempt.number}
            </span>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-ink leading-tight">
              {attempt.assessmentTitle}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {/* Autosave Status */}
            <div
              className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border font-mono ${
                savingState === "SAVING"
                  ? "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                  : savingState === "ERROR"
                  ? "bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800"
                  : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
              }`}
            >
              {savingState === "SAVING" ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600 dark:text-amber-400" />
                  <span>Saving...</span>
                </>
              ) : savingState === "ERROR" ? (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                  <span>Save error</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Autosaved {timeAgoText}</span>
                </>
              )}
            </div>

            {/* Timer Countdown (if applicable) */}
            {secondsRemaining !== null && (
              <div
                className={`flex items-center gap-1.5 text-xs font-mono font-semibold px-3 py-1 rounded border ${
                  isLowTime
                    ? "bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800 animate-pulse"
                    : "bg-surface-subtle text-ink border-border"
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-ink-muted" />
                <span>{formatTimer(secondsRemaining)} left</span>
              </div>
            )}
          </div>
        </div>

        {/* Question Palette Navigation Bar */}
        <div className="card-paper p-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <span className="text-xs font-mono text-ink-muted uppercase">Palette:</span>

          <div className="flex flex-wrap items-center gap-1.5 flex-1 max-w-2xl">
            {attempt.questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              const ans = answers[q.questionId];
              const isAnswered = ans && ((ans.response && ans.response.trim().length > 0) || ans.audioFileKey);

              return (
                <button
                  key={q.questionId}
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-7 px-2.5 rounded text-xs font-mono font-semibold transition-all ${
                    isCurrent
                      ? "ring-2 font-bold shadow-xs scale-105"
                      : isAnswered
                      ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-200 dark:hover:bg-emerald-900"
                      : "bg-surface-subtle text-ink-muted border border-border hover:bg-surface"
                  }`}
                  style={
                    isCurrent
                      ? {
                          backgroundColor: tokens.primary,
                          color: tokens.primaryFg,
                          boxShadow: `0 0 0 2px ${tokens.accent}`,
                        }
                      : {}
                  }
                >
                  {q.order}
                  {q.type === "AUDIO" && " 🎙️"}
                </button>
              );
            })}
          </div>

          <span className="text-xs font-mono text-ink-muted">
            {answeredCount} of {totalQuestions} Answered
          </span>
        </div>
      </div>

      {/* Question Runner Card */}
      <div key={currentQuestion.questionId} className="card-paper p-6 sm:p-8 space-y-6 animate-fade-in-up">
        <div className="flex items-center justify-between text-xs text-ink-muted border-b border-border-subtle pb-3">
          <span className="font-mono font-semibold">
            QUESTION {currentQuestion.order} OF {totalQuestions} · {currentQuestion.type}
          </span>
          <span className="font-mono font-medium">
            {currentQuestion.maxPoints} {currentQuestion.maxPoints === 1 ? "Point" : "Points"}
          </span>
        </div>

        {/* Question Prompt */}
        {currentQuestion.type === "AUDIO" ? (
          <AudioQuestionPresentation
            prompt={currentQuestion.prompt}
            maxDurationSec={currentQuestion.maxDurationSec || 90}
            maxPoints={currentQuestion.maxPoints}
            tokens={tokens}
          />
        ) : (
          <h3 className="text-lg sm:text-xl font-medium text-ink leading-relaxed">
            {currentQuestion.prompt}
          </h3>
        )}

        {/* Question Input by Type */}
        <div className="pt-2">
          {/* 1. MCQ (Single Select) */}
          {currentQuestion.type === "MCQ" && currentQuestion.options && (
            <div className="space-y-2.5">
              {currentQuestion.options.map((opt) => {
                const isSelected = answers[currentQuestion.questionId]?.response === opt.id;
                return (
                  <label
                    key={opt.id}
                    onClick={() => handleSelectOption(opt.id)}
                    className={`flex items-start gap-3.5 p-4 rounded-lg border cursor-pointer transition-all duration-150 active:scale-[0.995] ${
                      isSelected
                        ? "border-emerald-600 bg-emerald-50/50 shadow-xs"
                        : "border-border hover:bg-surface-subtle hover:border-ink-muted"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`q-${currentQuestion.questionId}`}
                      checked={isSelected}
                      onChange={() => handleSelectOption(opt.id)}
                      className="mt-1 text-emerald-700 focus:ring-emerald-600 h-4 w-4"
                    />
                    <span className="text-xs sm:text-sm text-ink leading-relaxed">
                      {opt.text}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          {/* 2. MULTI (Multiple Select) */}
          {currentQuestion.type === "MULTI" && currentQuestion.options && (
            <div className="space-y-2.5">
              <span className="text-xs font-mono text-ink-muted block mb-1">
                (Select all that apply)
              </span>
              {currentQuestion.options.map((opt) => {
                const currentResp = answers[currentQuestion.questionId]?.response;
                let isSelected = false;
                try {
                  if (currentResp) {
                    const parsed = JSON.parse(currentResp);
                    isSelected = Array.isArray(parsed) && parsed.includes(opt.id);
                  }
                } catch {
                  isSelected = currentResp === opt.id;
                }

                return (
                  <label
                    key={opt.id}
                    onClick={() => handleToggleMulti(opt.id)}
                    className={`flex items-start gap-3.5 p-4 rounded-lg border cursor-pointer transition-all duration-150 active:scale-[0.995] ${
                      isSelected
                        ? "border-emerald-600 bg-emerald-50/50 shadow-xs"
                        : "border-border hover:bg-surface-subtle hover:border-ink-muted"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleToggleMulti(opt.id)}
                      className="mt-1 text-emerald-700 focus:ring-emerald-600 h-4 w-4 rounded"
                    />
                    <span className="text-xs sm:text-sm text-ink leading-relaxed">
                      {opt.text}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          {/* 3. WRITTEN (AI Graded) */}
          {currentQuestion.type === "WRITTEN" && (
            <div className="space-y-3">
              <textarea
                rows={7}
                value={answers[currentQuestion.questionId]?.response || ""}
                onChange={(e) => handleWrittenChange(e.target.value)}
                placeholder="Compose your comprehensive response here. Outline your technical approach, decisions, and trade-offs..."
                className="w-full p-4 text-sm font-sans text-ink bg-surface rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent leading-relaxed transition-colors"
              />

              <div className="flex items-center justify-between text-xs text-ink-muted font-mono">
                <span>
                  Words:{" "}
                  {(answers[currentQuestion.questionId]?.response || "")
                    .trim()
                    .split(/\s+/)
                    .filter(Boolean).length}
                </span>
                <span>
                  Characters: {(answers[currentQuestion.questionId]?.response || "").length}
                </span>
              </div>
            </div>
          )}

          {/* 4. AUDIO / LIVE CALL ASSESSMENT (Dual Method) */}
          {currentQuestion.type === "AUDIO" && (
            <div className="space-y-5">
              {/* Method Switcher Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-surface-subtle border border-border rounded-xl">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-ink flex items-center gap-2">
                    <span>Choose Assessment Method for Question #{currentQuestion.order}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-300">
                      Two Options Available
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-muted">
                    Complete this question via a <strong>Live Phone Call</strong> with an AI business owner, OR submit a <strong>Recorded Audio Pitch</strong>.
                  </p>
                </div>

                <div className="flex items-center p-1 bg-surface border border-border rounded-lg self-start sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setAudioMode("live_call")}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-all ${
                      audioMode === "live_call"
                        ? "bg-brand text-brand-fg shadow-xs font-bold"
                        : "text-ink-muted hover:text-ink hover:bg-surface-subtle"
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Live Call Assessment</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudioMode("recorded")}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-all ${
                      audioMode === "recorded"
                        ? "bg-brand text-brand-fg shadow-xs font-bold"
                        : "text-ink-muted hover:text-ink hover:bg-surface-subtle"
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Recorded Audio Pitch</span>
                  </button>
                </div>
              </div>

              {/* Status if candidate already completed a live call */}
              {(() => {
                const existing = answers[currentQuestion.questionId]?.response;
                if (!existing) return null;
                try {
                  const parsed = JSON.parse(existing);
                  if (parsed.method === "LIVE_CALL") {
                    return (
                      <div className="p-3 rounded-lg border border-emerald-300 bg-emerald-50/70 text-xs text-emerald-900 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>
                            <strong>Live Call Completed:</strong> Scored <strong>{parsed.score}/100</strong>. Your full transcript and AI evaluation are saved as your response for Question #{currentQuestion.order}.
                          </span>
                        </div>
                        <span className="text-[10px] font-mono font-bold bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded">
                          ANSWER SAVED
                        </span>
                      </div>
                    );
                  }
                } catch {}
                return null;
              })()}

              {/* METHOD 1: LIVE CALL ASSESSMENT */}
              {audioMode === "live_call" ? (
                <div className="space-y-3">
                  <PracticePitchStudio
                    tokens={tokens}
                    customPrompt={currentQuestion.prompt}
                    isAssessmentMode={true}
                    onCallCompleted={handleLiveCallCompleted}
                  />
                </div>
              ) : (
                /* METHOD 2: RECORDED AUDIO PITCH */
                <div className="space-y-3">
                  {answers[currentQuestion.questionId]?.audioFileKey && (
                    <div className="p-3 rounded-lg border border-emerald-300 bg-emerald-50/70 text-xs text-emerald-900 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          <strong>Recorded Audio Pitch Saved:</strong> Audio take attached. It will be evaluated across all 9 criteria by Google Gemini upon submitting your final assessment.
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded">
                        PITCH SAVED
                      </span>
                    </div>
                  )}
                  <div className="p-3 rounded-lg border border-teal-600/20 bg-teal-50/40 text-[11px] text-teal-900 flex items-center justify-between">
                    <span>
                      🎙️ <strong>Recorded Audio Pitch:</strong> Record your 60 to 90-second cold outreach pitch. Speak clearly into your microphone; your recording will be evaluated across all 9 criteria upon exam submission.
                    </span>
                  </div>
                  <AudioPitchRecorder
                    initialAudio={answers[currentQuestion.questionId]?.audioFileKey}
                    maxDurationSec={currentQuestion.maxDurationSec || 120}
                    onAudioSaved={handleAudioSaved}
                    tokens={tokens}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Question Footer Navigation Controls */}
        <div className="pt-6 border-t border-border-subtle flex items-center justify-between">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            className="px-4 py-2 rounded text-xs font-semibold border border-border bg-surface hover:bg-surface-subtle text-ink flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>

          <div className="flex items-center gap-3">
            {currentIndex < totalQuestions - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => Math.min(totalQuestions - 1, prev + 1))}
                className="px-5 py-2.5 rounded text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-transform active:scale-95"
                style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
              >
                <span>Next Question</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(true)}
                className="px-6 py-2.5 rounded text-xs font-bold flex items-center gap-2 shadow-xs transition-transform active:scale-95"
                style={{ backgroundColor: tokens.accent, color: "#FFFFFF" }}
              >
                <Send className="w-4 h-4" />
                <span>Submit Final Assessment</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {isSubmitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in">
          <div className="card-paper max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-xl font-bold tracking-tight text-ink">
              Submit Assessment?
            </h3>

            {unansweredCount > 0 ? (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800 space-y-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Unanswered Questions Detected</span>
                </div>
                <p>
                  You have answered <strong>{answeredCount}</strong> of <strong>{totalQuestions}</strong> questions.
                  Leaving <strong>{unansweredCount}</strong> unanswered may affect your final score percentage.
                </p>
              </div>
            ) : (
              <p className="text-xs text-ink-muted leading-relaxed">
                You have answered all <strong>{totalQuestions}</strong> questions. Once submitted, your examination will be evaluated by the assessment and AI grading engine.
              </p>
            )}

            {submitError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                {submitError}
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsSubmitModalOpen(false)}
                className="px-4 py-2 rounded text-xs font-semibold border border-border bg-white hover:bg-surface-subtle text-ink"
              >
                Return to Review
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleFinalSubmit}
                className="px-5 py-2 rounded text-xs font-bold flex items-center gap-2 shadow-xs disabled:opacity-50"
                style={{ backgroundColor: tokens.accent, color: "#FFFFFF" }}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Grading Assessment...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Confirm & Grade</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
