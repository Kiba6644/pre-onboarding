"use client";

import { useState } from "react";
import { AtRiskCandidate } from "@/lib/dal/analytics";
import { AlertTriangle, Clock, RefreshCw, KeyRound, CheckCircle2, ChevronRight } from "lucide-react";
import ResetAttemptsModal from "./ResetAttemptsModal";

interface AtRiskCandidatesProps {
  candidates: AtRiskCandidate[];
  onRefresh?: () => void;
}

export default function AtRiskCandidates({
  candidates,
  onRefresh,
}: AtRiskCandidatesProps) {
  const [selectedCandidate, setSelectedCandidate] = useState<AtRiskCandidate | null>(null);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);

  async function handleResendCredentials(candidate: AtRiskCandidate) {
    try {
      setResendingId(candidate.id);
      const res = await fetch(`/api/candidates/${candidate.id}/resend-credentials`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to resend");
      setActionSuccess(`Credentials resent to ${candidate.name} (${candidate.email})`);
      setTimeout(() => setActionSuccess(null), 5000);
    } catch (err: any) {
      alert(err.message || "Failed to resend credentials");
    } finally {
      setResendingId(null);
    }
  }

  function handleOpenReset(candidate: AtRiskCandidate) {
    setSelectedCandidate(candidate);
    setIsResetOpen(true);
  }

  return (
    <div className="card-paper p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-ink">
              At-Risk &amp; Stalled Candidates
            </h2>
            {candidates.length > 0 && (
              <span className="px-2 py-0.5 text-xs font-bold bg-status-danger-bg text-status-danger border border-status-danger-border rounded-full font-mono">
                {candidates.length} Flagged
              </span>
            )}
          </div>
          <p className="text-xs text-ink-muted">
            Candidates who exhausted all 5 attempts without clearing or have stalled with no portal activity.
          </p>
        </div>
      </div>

      {actionSuccess && (
        <div className="mt-4 p-3 bg-status-success-bg border border-status-success-border rounded-md text-xs text-status-success flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {candidates.length === 0 ? (
        <div className="py-8 text-center text-xs text-ink-muted">
          <CheckCircle2 className="w-8 h-8 mx-auto text-status-success mb-2" />
          <p className="font-semibold text-ink">No candidates currently at-risk.</p>
          <p className="text-ink-faint">All active candidates are progressing through training or assessments normally.</p>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-border">
          {candidates.map((c) => (
            <div
              key={c.id}
              className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-surface-subtle/50 px-2 rounded-md transition-colors"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-xs sm:text-sm text-ink">{c.name}</span>
                  <span className="text-xs text-ink-muted font-mono">{c.email}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-sm bg-surface-subtle text-ink-muted border border-border">
                    {c.jobTrackName}
                  </span>
                </div>

                {/* Reason Pills */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {c.reasons.map((r, i) => (
                    <span
                      key={i}
                      className={`text-[10px] px-2 py-0.5 rounded-sm font-medium border flex items-center gap-1 ${
                        r.code === "ATTEMPTS_EXHAUSTED"
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {r.code === "ATTEMPTS_EXHAUSTED" ? (
                        <AlertTriangle className="w-2.5 h-2.5 text-red-600" />
                      ) : (
                        <Clock className="w-2.5 h-2.5 text-amber-600" />
                      )}
                      <span>{r.label}</span>
                    </span>
                  ))}
                </div>

                <div className="text-[11px] text-ink-muted flex items-center gap-3">
                  <span>Training: <strong>{c.trainingProgressPct}%</strong></span>
                  <span>Best Score: <strong>{c.bestScorePct}%</strong></span>
                  <span>Attempts: <strong className={c.attemptsCount >= 5 ? "text-status-danger" : ""}>{c.attemptsCount}/5</strong></span>
                  <span>Inactive: <strong>{c.daysInactive} days</strong></span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 shrink-0 self-start md:self-center">
                <button
                  onClick={() => handleResendCredentials(c)}
                  disabled={resendingId === c.id}
                  className="px-2.5 py-1 text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface border border-border rounded-md transition-colors flex items-center gap-1"
                  title="Regenerate and email portal credentials"
                >
                  <KeyRound className="w-3 h-3" />
                  <span>{resendingId === c.id ? "Resending..." : "Resend Credentials"}</span>
                </button>

                <button
                  onClick={() => handleOpenReset(c)}
                  className="px-2.5 py-1 text-xs font-semibold text-status-danger hover:bg-status-danger-bg border border-status-danger-border rounded-md transition-colors flex items-center gap-1"
                  title="Grant candidate a fresh set of attempts"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Reset Attempts</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reset Attempts Modal */}
      <ResetAttemptsModal
        isOpen={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        candidate={
          selectedCandidate
            ? {
                id: selectedCandidate.id,
                name: selectedCandidate.name,
                email: selectedCandidate.email,
                attemptsCount: selectedCandidate.attemptsCount,
              }
            : null
        }
        onSuccess={(id, message) => {
          setActionSuccess(message);
          setTimeout(() => setActionSuccess(null), 5000);
          if (onRefresh) onRefresh();
        }}
      />
    </div>
  );
}
