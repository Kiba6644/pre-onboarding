"use client";

import { useState } from "react";
import { AlertTriangle, X, RefreshCw, CheckCircle2 } from "lucide-react";

interface ResetAttemptsModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: {
    id: string;
    name: string;
    email: string;
    attemptsCount: number;
  } | null;
  onSuccess: (candidateId: string, message: string) => void;
}

export default function ResetAttemptsModal({
  isOpen,
  onClose,
  candidate,
  onSuccess,
}: ResetAttemptsModalProps) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !candidate) return null;

  async function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (reason.trim().length < 5) {
      setError("Please provide a clear justification reason (minimum 5 characters).");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`/api/candidates/${candidate!.id}/reset-attempts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to reset attempts");
      }

      onSuccess(candidate!.id, data.message || `Reset attempts for ${candidate!.name}.`);
      setReason("");
      onClose();
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-surface rounded-lg border border-border shadow-lg max-w-md w-full overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-border flex items-center justify-between bg-surface-subtle">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-status-danger-bg text-status-danger border border-status-danger-border">
              <RefreshCw className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold tracking-tight text-ink">
              Reset Assessment Attempts
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-ink-muted hover:text-ink p-1 rounded-md transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content & Form */}
        <form onSubmit={handleResetSubmit} className="p-5 space-y-4">
          <div className="bg-surface-subtle p-3 rounded-md border border-border-subtle text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-ink-muted">Candidate:</span>
              <span className="font-semibold text-ink">{candidate.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Email:</span>
              <span className="text-ink font-mono">{candidate.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Prior Attempts:</span>
              <span className="font-bold text-status-danger">{candidate.attemptsCount} / 5</span>
            </div>
          </div>

          <div className="p-3 bg-amber-50 border border-amber-200 rounded-md flex gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong>Audit Notice:</strong> Resetting will archive prior attempt history and grant a fresh quota of 5 attempts. This action is permanently logged to the manager audit trail.
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
              Justification Reason <span className="text-status-danger">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Candidate experienced verified network outage during attempt #5; approved by Engineering Director."
              className="w-full text-xs p-2.5 rounded-md border border-border bg-surface text-ink placeholder:text-ink-faint focus:outline-hidden focus:ring-1 focus:ring-brand focus:border-brand"
            />
          </div>

          {error && (
            <div className="text-xs text-status-danger bg-status-danger-bg p-2.5 rounded-md border border-status-danger-border">
              {error}
            </div>
          )}

          {/* Action buttons */}
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-subtle border border-border rounded-md transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-status-danger hover:bg-red-700 rounded-md transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Resetting...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Confirm Reset</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
