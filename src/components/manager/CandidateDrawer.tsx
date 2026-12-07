"use client";

import { useEffect, useState } from "react";
import {
  X,
  User,
  GraduationCap,
  Award,
  FileCheck2,
  FileSpreadsheet,
  Download,
  KeyRound,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Clock,
} from "lucide-react";
import ResetAttemptsModal from "./ResetAttemptsModal";

interface CandidateDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  candidateId: string | null;
  companySlug: string;
  onCandidateUpdated?: () => void;
}

export default function CandidateDrawer({
  isOpen,
  onClose,
  candidateId,
  companySlug,
  onCandidateUpdated,
}: CandidateDrawerProps) {
  const [candidate, setCandidate] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "attempts" | "lessons" | "documents">("overview");

  const [isResetOpen, setIsResetOpen] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!isOpen || !candidateId) {
      setCandidate(null);
      return;
    }

    async function fetchCandidateDetails() {
      try {
        setLoading(true);
        setError(null);
        // We can fetch from `/api/candidates` list or fetch directly
        const res = await fetch(`/api/candidates?search=${candidateId}`);
        const data = await res.json();
        if (data.candidates && data.candidates.length > 0) {
          const match = data.candidates.find((c: any) => c.id === candidateId) || data.candidates[0];
          setCandidate(match);
        } else {
          setError("Candidate details could not be retrieved.");
        }
      } catch (err: any) {
        setError(err.message || "Failed to load candidate details");
      } finally {
        setLoading(false);
      }
    }

    fetchCandidateDetails();
  }, [isOpen, candidateId]);

  if (!isOpen) return null;

  async function handleResend() {
    if (!candidate) return;
    try {
      setResending(true);
      const res = await fetch(`/api/candidates/${candidate.id}/resend-credentials`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to resend credentials");
      setActionSuccess("Temporary password regenerated and emailed successfully.");
      setTimeout(() => setActionSuccess(null), 5000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-ink/30 backdrop-blur-xs">
      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-2xl bg-surface border-l border-border shadow-xl flex flex-col">
          {/* Drawer Header */}
          <div className="px-6 py-5 bg-surface-subtle border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-brand/10 text-brand border border-brand/20 flex items-center justify-center font-bold text-sm">
                {candidate ? candidate.name.charAt(0) : "C"}
              </div>
              <div>
                <h2 className="text-base font-bold tracking-tight text-ink">
                  {candidate ? candidate.name : "Candidate Profile"}
                </h2>
                <p className="text-xs text-ink-muted">
                  {candidate?.email || (error ? "Error loading dossier" : "Loading candidate dossier...")}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {candidate && (
                <a
                  href={`/api/reports/pdf/${candidate.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 text-xs font-medium text-brand hover:bg-brand/10 border border-brand/30 rounded-md transition-colors flex items-center gap-1.5"
                  title="Open branded printable evaluation dossier"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Dossier PDF</span>
                </a>
              )}
              <button
                onClick={onClose}
                className="p-1.5 text-ink-muted hover:text-ink rounded-md transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {actionSuccess && (
              <div className="p-3 bg-status-success-bg border border-status-success-border rounded-md text-xs text-status-success flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{actionSuccess}</span>
              </div>
            )}

            {loading ? (
              <div className="py-16 text-center text-xs text-ink-muted flex flex-col items-center gap-2">
                <RefreshCw className="w-6 h-6 animate-spin text-brand" />
                <span>Loading complete candidate record...</span>
              </div>
            ) : error ? (
              <div className="p-4 bg-status-danger-bg border border-status-danger-border rounded-md text-xs text-status-danger">
                {error}
              </div>
            ) : candidate ? (
              <>
                {/* Profile Overview Card */}
                <div className="card-paper p-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-ink-muted block">
                      Candidate ID
                    </span>
                    <span className="font-mono text-ink font-medium">
                      {candidate.candidateId || "Not Assigned"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-ink-muted block">
                      Assigned Track
                    </span>
                    <span className="font-semibold text-ink">
                      {candidate.jobTrack?.name || "Unassigned"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-ink-muted block">
                      Joining Date
                    </span>
                    <span className="text-ink">
                      {candidate.joiningDate
                        ? new Date(candidate.joiningDate).toLocaleDateString()
                        : "TBD"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-ink-muted block">
                      Training Progress
                    </span>
                    <span className="font-bold text-ink">
                      {candidate.completedLessons || 0} lessons done
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-ink-muted block">
                      Assessment Score
                    </span>
                    <span
                      className={`font-bold font-mono ${
                        candidate.passed ? "text-status-success" : "text-ink"
                      }`}
                    >
                      {candidate.bestScore}% {candidate.passed ? "(Passed)" : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-ink-muted block">
                      Attempts Used
                    </span>
                    <span className="font-bold text-ink">
                      {candidate.attemptsCount} / 5
                    </span>
                  </div>
                </div>

                {/* Quick Action Buttons */}
                <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                  <button
                    onClick={handleResend}
                    disabled={resending}
                    className="px-3 py-1.5 text-xs font-medium text-ink border border-border hover:bg-surface-subtle rounded-md transition-colors flex items-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-ink-muted" />
                    <span>{resending ? "Resending..." : "Resend Credentials"}</span>
                  </button>

                  <button
                    onClick={() => setIsResetOpen(true)}
                    className="px-3 py-1.5 text-xs font-semibold text-status-danger border border-status-danger-border hover:bg-status-danger-bg rounded-md transition-colors flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reset Attempts</span>
                  </button>

                  <a
                    href={`/api/reports/pdf/${candidate.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 text-xs font-semibold text-brand bg-brand/10 border border-brand/30 hover:bg-brand/20 rounded-md transition-colors flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Printable Report</span>
                  </a>
                </div>

                {/* Offer Letter Badge */}
                <div className="p-3 bg-surface-subtle border border-border rounded-md text-xs flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-ink block">Offer Letter Status</span>
                    <span className="text-ink-muted">
                      {candidate.offerLetter
                        ? `Published (${candidate.offerLetter.fileName})`
                        : "No offer letter uploaded yet."}
                    </span>
                  </div>
                  <div>
                    {candidate.offerLetter ? (
                      <span className="px-2 py-0.5 rounded-sm bg-status-success-bg text-status-success border border-status-success-border font-bold text-[10px]">
                        {candidate.offerLetter.acknowledgedAt ? "ACKNOWLEDGED" : "ISSUED"}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-sm bg-surface text-ink-muted border border-border text-[10px]">
                        PENDING
                      </span>
                    )}
                  </div>
                </div>

                {/* Latest Attempt Detail */}
                {candidate.latestAttempt && (
                  <div className="card-paper p-4 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-sm text-ink">
                        Latest Assessment (Attempt #{candidate.latestAttempt.number})
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-sm font-bold border ${
                          candidate.latestAttempt.passed
                            ? "bg-status-success-bg text-status-success border-status-success-border"
                            : "bg-status-danger-bg text-status-danger border-status-danger-border"
                        }`}
                      >
                        {candidate.latestAttempt.passed ? "PASSED" : "FAILED"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-ink-muted">
                      <div>
                        Score:{" "}
                        <strong className="text-ink font-mono">
                          {candidate.latestAttempt.scorePct ?? 0}%
                        </strong>
                      </div>
                      <div>
                        Status: <strong className="text-ink">{candidate.latestAttempt.status}</strong>
                      </div>
                      <div className="col-span-2">
                        Submitted:{" "}
                        <span className="text-ink">
                          {candidate.latestAttempt.submittedAt
                            ? new Date(candidate.latestAttempt.submittedAt).toLocaleString()
                            : "In Progress"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : null}
          </div>

          {/* Drawer Footer */}
          <div className="px-6 py-4 bg-surface-subtle border-t border-border flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-medium text-ink bg-surface border border-border hover:bg-surface-subtle rounded-md transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>

      {/* Reset Attempts Dialog */}
      <ResetAttemptsModal
        isOpen={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        candidate={
          candidate
            ? {
                id: candidate.id,
                name: candidate.name,
                email: candidate.email,
                attemptsCount: candidate.attemptsCount,
              }
            : null
        }
        onSuccess={(id, message) => {
          setActionSuccess(message);
          setTimeout(() => setActionSuccess(null), 5000);
          if (onCandidateUpdated) onCandidateUpdated();
        }}
      />
    </div>
  );
}
