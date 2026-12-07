"use client";

import { useState } from "react";
import {
  FileCheck2,
  CheckCircle,
  XCircle,
  Eye,
  Search,
  Filter,
  FileText,
  AlertCircle,
  X,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";

interface DocumentItem {
  id: string;
  userId: string;
  documentTypeId: string;
  fileKey: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  status: string; // UPLOADED, VERIFIED, REJECTED
  reviewedBy: string | null;
  reviewNote: string | null;
  reviewedAt: string | Date | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  documentType: {
    id: string;
    key: string;
    label: string;
    required: boolean;
  };
  user: {
    id: string;
    name: string;
    email: string;
    candidateId: string | null;
    jobTrack: {
      id: string;
      name: string;
    } | null;
  };
}

interface DocumentReviewQueueProps {
  initialDocuments: DocumentItem[];
  jobTracks: Array<{ id: string; name: string }>;
  companySlug: string;
  onRefresh?: () => void;
}

export default function DocumentReviewQueue({
  initialDocuments,
  jobTracks,
  companySlug,
  onRefresh,
}: DocumentReviewQueueProps) {
  const [documents, setDocuments] = useState<DocumentItem[]>(initialDocuments);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"UPLOADED" | "VERIFIED" | "REJECTED" | "ALL">("UPLOADED");
  const [trackFilter, setTrackFilter] = useState("ALL");

  // Rejection modal
  const [rejectingDoc, setRejectingDoc] = useState<DocumentItem | null>(null);
  const [rejectionNote, setRejectionNote] = useState("");
  const [submittingReject, setSubmittingReject] = useState(false);
  const [rejectError, setRejectError] = useState<string | null>(null);

  // Preview modal
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);

  // Instant notification feedback
  const [feedback, setFeedback] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Client filtering
  const filteredDocs = documents.filter((doc) => {
    if (statusFilter !== "ALL" && doc.status !== statusFilter) return false;
    if (trackFilter !== "ALL" && doc.user.jobTrack?.id !== trackFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      const matchName = doc.user.name.toLowerCase().includes(q);
      const matchEmail = doc.user.email.toLowerCase().includes(q);
      const matchFile = doc.fileName.toLowerCase().includes(q);
      const matchType = doc.documentType.label.toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchFile && !matchType) return false;
    }
    return true;
  });

  async function handleApprove(doc: DocumentItem) {
    try {
      setProcessingId(doc.id);
      const res = await fetch(`/api/manager/documents/${doc.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: "VERIFY", reviewNote: "Verified and approved." }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to verify document");

      setDocuments((prev) =>
        prev.map((d) =>
          d.id === doc.id
            ? { ...d, status: "VERIFIED", reviewNote: "Verified and approved.", reviewedAt: new Date() }
            : d
        )
      );

      setFeedback(`Approved "${doc.documentType.label}" for ${doc.user.name}.`);
      setTimeout(() => setFeedback(null), 4000);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setProcessingId(null);
    }
  }

  async function handleConfirmReject(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectingDoc) return;
    if (rejectionNote.trim().length < 5) {
      setRejectError("Please provide a specific rejection note (minimum 5 characters).");
      return;
    }

    try {
      setSubmittingReject(true);
      setRejectError(null);

      const res = await fetch(`/api/manager/documents/${rejectingDoc.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: "REJECT", reviewNote: rejectionNote.trim() }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reject document");

      setDocuments((prev) =>
        prev.map((d) =>
          d.id === rejectingDoc.id
            ? {
                ...d,
                status: "REJECTED",
                reviewNote: rejectionNote.trim(),
                reviewedAt: new Date(),
              }
            : d
        )
      );

      setFeedback(`Rejected "${rejectingDoc.documentType.label}" for ${rejectingDoc.user.name}.`);
      setTimeout(() => setFeedback(null), 4000);

      setRejectingDoc(null);
      setRejectionNote("");
      if (onRefresh) onRefresh();
    } catch (err: any) {
      setRejectError(err.message || "Failed to process rejection.");
    } finally {
      setSubmittingReject(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Search and Filters */}
      <div className="card-paper p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search candidate name, email, or document type..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md border border-border bg-surface text-ink placeholder:text-ink-faint focus:outline-hidden focus:ring-1 focus:ring-brand focus:border-brand"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Status Tabs */}
          <div className="flex bg-surface-subtle p-0.5 rounded-md border border-border text-xs">
            <button
              onClick={() => setStatusFilter("UPLOADED")}
              className={`px-2.5 py-1 rounded-sm font-medium transition-colors ${
                statusFilter === "UPLOADED"
                  ? "bg-surface text-brand font-semibold shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Pending ({documents.filter((d) => d.status === "UPLOADED").length})
            </button>
            <button
              onClick={() => setStatusFilter("VERIFIED")}
              className={`px-2.5 py-1 rounded-sm font-medium transition-colors ${
                statusFilter === "VERIFIED"
                  ? "bg-surface text-brand font-semibold shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Verified
            </button>
            <button
              onClick={() => setStatusFilter("REJECTED")}
              className={`px-2.5 py-1 rounded-sm font-medium transition-colors ${
                statusFilter === "REJECTED"
                  ? "bg-surface text-brand font-semibold shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Rejected
            </button>
            <button
              onClick={() => setStatusFilter("ALL")}
              className={`px-2.5 py-1 rounded-sm font-medium transition-colors ${
                statusFilter === "ALL"
                  ? "bg-surface text-brand font-semibold shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              All
            </button>
          </div>

          <select
            value={trackFilter}
            onChange={(e) => setTrackFilter(e.target.value)}
            className="text-xs py-1.5 px-2.5 rounded-md border border-border bg-surface text-ink focus:outline-hidden focus:ring-1 focus:ring-brand"
          >
            <option value="ALL">All Tracks</option>
            {jobTracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-status-success-bg border border-status-success-border rounded-md text-xs text-status-success flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Review Queue Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredDocs.length === 0 ? (
          <div className="col-span-full card-paper p-12 text-center text-xs text-ink-muted">
            <CheckCircle2 className="w-8 h-8 mx-auto text-status-success mb-2" />
            <p className="font-semibold text-ink">No documents matching this view.</p>
            <p className="text-ink-faint">
              {statusFilter === "UPLOADED"
                ? "The verification queue is clear! All submitted documents have been reviewed."
                : "No matching records found."}
            </p>
          </div>
        ) : (
          filteredDocs.map((doc) => {
            const isPending = doc.status === "UPLOADED";
            const isVerified = doc.status === "VERIFIED";
            const isRejected = doc.status === "REJECTED";
            const isProcessing = processingId === doc.id;

            return (
              <div
                key={doc.id}
                className="card-paper p-4 flex flex-col justify-between space-y-3 hover:shadow-xs transition-shadow"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-sm bg-surface-subtle border border-border text-ink-muted">
                      {doc.documentType.label}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-sm border uppercase ${
                        isVerified
                          ? "bg-status-success-bg text-status-success border-status-success-border"
                          : isRejected
                          ? "bg-status-danger-bg text-status-danger border-status-danger-border"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {doc.status}
                    </span>
                  </div>

                  <div className="mt-3">
                    <h3 className="font-bold text-sm text-ink">{doc.user.name}</h3>
                    <p className="text-xs text-ink-muted font-mono">{doc.user.email}</p>
                    <p className="text-[11px] text-ink-faint mt-0.5">
                      Track: {doc.user.jobTrack?.name || "General"}
                    </p>
                  </div>

                  <div className="mt-3 p-2.5 rounded-md bg-surface-subtle border border-border-subtle text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-ink-muted text-[11px] truncate max-w-[180px]">
                        {doc.fileName}
                      </span>
                      <span className="text-ink-faint text-[10px]">
                        {Math.round(doc.fileSize / 1024)} KB
                      </span>
                    </div>
                    <div className="text-[10px] text-ink-faint">
                      Uploaded: {new Date(doc.createdAt).toLocaleDateString()}
                    </div>
                    {doc.reviewNote && (
                      <div className="pt-1 text-[11px] border-t border-border-subtle text-ink-muted">
                        <span className="font-medium text-ink">Review Note:</span> {doc.reviewNote}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions Bar */}
                <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                  <button
                    onClick={() => setPreviewDoc(doc)}
                    className="px-2.5 py-1 text-xs font-medium text-ink-muted hover:text-ink border border-border rounded-md hover:bg-surface-subtle transition-colors flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {isPending ? (
                      <>
                        <button
                          onClick={() => {
                            setRejectingDoc(doc);
                            setRejectionNote("");
                            setRejectError(null);
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-status-danger hover:bg-status-danger-bg border border-status-danger-border rounded-md transition-colors flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                        <button
                          onClick={() => handleApprove(doc)}
                          disabled={isProcessing}
                          className="px-3 py-1 text-xs font-semibold text-white bg-status-success hover:bg-green-700 rounded-md transition-colors flex items-center gap-1 shadow-2xs disabled:opacity-50"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>{isProcessing ? "Verifying..." : "Approve"}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => {
                          setRejectingDoc(doc);
                          setRejectionNote(doc.reviewNote || "");
                          setRejectError(null);
                        }}
                        className="text-[11px] text-ink-muted hover:text-ink underline"
                      >
                        Change Status
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Document In-App Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-surface rounded-lg border border-border shadow-xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between bg-surface-subtle">
              <div>
                <h3 className="text-sm font-bold tracking-tight text-ink">
                  {previewDoc.documentType.label} - {previewDoc.fileName}
                </h3>
                <p className="text-[11px] text-ink-muted">
                  Candidate: {previewDoc.user.name} ({previewDoc.user.email})
                </p>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="p-1 rounded-md text-ink-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 p-6 overflow-y-auto bg-surface-subtle/40 text-center flex flex-col items-center justify-center min-h-[300px]">
              <FileText className="w-16 h-16 text-brand mb-3" />
              <div className="text-sm font-bold text-ink mb-1">{previewDoc.fileName}</div>
              <div className="text-xs text-ink-muted mb-4">
                Type: {previewDoc.mimeType} | Size: {Math.round(previewDoc.fileSize / 1024)} KB
              </div>
              <div className="p-3 bg-surface border border-border rounded-md text-xs max-w-md text-left space-y-1">
                <div className="text-ink-muted">Storage File Key:</div>
                <div className="font-mono text-ink text-[11px] break-all">{previewDoc.fileKey}</div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-border bg-surface flex justify-between items-center">
              <span className="text-xs text-ink-muted">
                Status: <strong className="uppercase">{previewDoc.status}</strong>
              </span>
              <button
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-1.5 text-xs font-medium text-ink bg-surface border border-border hover:bg-surface-subtle rounded-md"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Rejection Reason Modal */}
      {rejectingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-surface rounded-lg border border-border shadow-xl max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between bg-status-danger-bg">
              <div className="flex items-center gap-2">
                <XCircle className="w-4 h-4 text-status-danger" />
                <h3 className="text-base font-bold tracking-tight text-ink">
                  Reject Candidate Document
                </h3>
              </div>
              <button
                onClick={() => setRejectingDoc(null)}
                className="p-1 rounded-md text-ink-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="p-5 space-y-4">
              <div className="text-xs text-ink-muted space-y-1 bg-surface-subtle p-3 rounded-md border border-border-subtle">
                <div>Document: <strong>{rejectingDoc.documentType.label}</strong></div>
                <div>Candidate: <strong>{rejectingDoc.user.name}</strong> ({rejectingDoc.user.email})</div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Rejection Reason (Emailed to Candidate) <span className="text-status-danger">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={rejectionNote}
                  onChange={(e) => setRejectionNote(e.target.value)}
                  placeholder="e.g., The uploaded Aadhaar card scan is blurry and does not show the full 12 digits clearly. Please re-upload a crisp color photo or scan."
                  className="w-full text-xs p-2.5 rounded-md border border-border bg-surface text-ink placeholder:text-ink-faint focus:outline-hidden focus:ring-1 focus:ring-status-danger focus:border-status-danger"
                />
              </div>

              {rejectError && (
                <div className="text-xs text-status-danger bg-status-danger-bg p-2.5 rounded-md border border-status-danger-border">
                  {rejectError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setRejectingDoc(null)}
                  disabled={submittingReject}
                  className="px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink border border-border rounded-md hover:bg-surface-subtle"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReject}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-status-danger hover:bg-red-700 rounded-md transition-colors disabled:opacity-50"
                >
                  {submittingReject ? "Rejecting..." : "Confirm Rejection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
