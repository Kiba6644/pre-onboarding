"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Filter,
  Download,
  KeyRound,
  RefreshCw,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ChevronRight,
  SlidersHorizontal,
  UserPlus,
  Upload,
} from "lucide-react";
import ResetAttemptsModal from "./ResetAttemptsModal";
import CandidateDrawer from "./CandidateDrawer";
import AddCandidateModal from "./AddCandidateModal";
import CsvBulkUploadModal from "./CsvBulkUploadModal";

interface CandidateItem {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  candidateId?: string | null;
  joiningDate?: string | Date | null;
  status: string;
  role: string;
  jobTrack?: { id: string; name: string } | null;
  attemptsCount: number;
  latestAttempt?: {
    id: string;
    number: number;
    scorePct: number | null;
    passed: boolean;
    status: string;
    submittedAt: string | null;
  } | null;
  bestScore: number;
  passed: boolean;
  completedLessons: number;
  documentsCount: number;
  offerLetter?: any;
  createdAt: string | Date;
}

interface CandidatesTableProps {
  candidates: CandidateItem[];
  jobTracks: Array<{ id: string; name: string }>;
  companySlug: string;
  onRefresh?: () => void;
}

export default function CandidatesTable({
  candidates,
  jobTracks,
  companySlug,
  onRefresh,
}: CandidatesTableProps) {
  const [search, setSearch] = useState("");
  const [selectedTrack, setSelectedTrack] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modal / Drawer state
  const [drawerCandidateId, setDrawerCandidateId] = useState<string | null>(null);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [resetTargetCandidate, setResetTargetCandidate] = useState<CandidateItem | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isCsvOpen, setIsCsvOpen] = useState(false);

  const router = useRouter();

  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  // Filter candidates
  const filteredCandidates = useMemo(() => {
    return candidates.filter((c) => {
      // Search
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const matchesName = c.name.toLowerCase().includes(q);
        const matchesEmail = c.email.toLowerCase().includes(q);
        const matchesId = c.candidateId ? c.candidateId.toLowerCase().includes(q) : false;
        if (!matchesName && !matchesEmail && !matchesId) return false;
      }

      // Track filter
      if (selectedTrack !== "ALL" && c.jobTrack?.id !== selectedTrack) {
        return false;
      }

      // Status filter
      if (selectedStatus === "PASSED" && !c.passed) return false;
      if (selectedStatus === "FAILED" && (c.passed || c.attemptsCount === 0)) return false;
      if (selectedStatus === "AT_RISK" && (c.passed || c.attemptsCount < 5)) return false;
      if (selectedStatus === "NOT_STARTED" && (c.attemptsCount > 0 || c.completedLessons > 0)) return false;
      if (selectedStatus === "IN_PROGRESS" && (c.passed || (c.attemptsCount === 0 && c.completedLessons === 0))) return false;
      if (selectedStatus === "DOCS_PENDING" && c.documentsCount === 0) return false;

      return true;
    });
  }, [candidates, search, selectedTrack, selectedStatus]);

  // Selection handlers
  function toggleSelectAll() {
    if (selectedIds.size === filteredCandidates.length && filteredCandidates.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredCandidates.map((c) => c.id)));
    }
  }

  function toggleSelectOne(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  }

  // Bulk actions
  async function handleBulkResendCredentials() {
    if (selectedIds.size === 0) return;
    try {
      setBulkLoading(true);
      let successCount = 0;
      for (const id of Array.from(selectedIds)) {
        const res = await fetch(`/api/candidates/${id}/resend-credentials`, {
          method: "POST",
        });
        if (res.ok) successCount++;
      }
      setBulkFeedback(`Successfully resent credentials to ${successCount} candidates.`);
      setTimeout(() => setBulkFeedback(null), 5000);
    } catch (err: any) {
      alert("Error during bulk resend: " + err.message);
    } finally {
      setBulkLoading(false);
    }
  }

  function handleBulkExportExcel() {
    const ids = Array.from(selectedIds).join(",");
    const url = `/api/reports/excel?candidateIds=${ids}`;
    window.open(url, "_blank");
  }

  return (
    <div className="space-y-4">
      {/* Search and Filter Control Bar */}
      <div className="card-paper p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search candidate name, email, or candidate ID..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md border border-border bg-surface text-ink placeholder:text-ink-faint focus:outline-hidden focus:ring-1 focus:ring-brand focus:border-brand"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Track:</span>
            <select
              value={selectedTrack}
              onChange={(e) => setSelectedTrack(e.target.value)}
              className="text-xs py-1.5 px-2.5 rounded-md border border-border bg-surface text-ink focus:outline-hidden focus:ring-1 focus:ring-brand"
            >
              <option value="ALL">All Tracks ({jobTracks.length})</option>
              {jobTracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <span>Status:</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs py-1.5 px-2.5 rounded-md border border-border bg-surface text-ink focus:outline-hidden focus:ring-1 focus:ring-brand"
            >
              <option value="ALL">All Statuses</option>
              <option value="NOT_STARTED">Not Started</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="PASSED">Passed Assessment</option>
              <option value="FAILED">Failed / Attempted</option>
              <option value="AT_RISK">At-Risk (5 Attempts Exhausted)</option>
            </select>
          </div>

          <button
            onClick={() => setIsAddOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-primary hover:bg-primary-hover rounded-md transition-all shadow-xs flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Candidate</span>
          </button>

          <button
            onClick={() => setIsCsvOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-ink bg-surface border border-border hover:bg-surface-subtle rounded-md transition-colors flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5 text-primary" />
            <span>CSV Import</span>
          </button>
        </div>
      </div>

      {/* Bulk Action Strip */}
      {selectedIds.size > 0 && (
        <div className="bg-brand/10 border border-brand/20 p-3 rounded-md flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-brand font-mono">
              {selectedIds.size} Candidate{selectedIds.size > 1 ? "s" : ""} Selected
            </span>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="text-ink-muted hover:text-ink underline text-[11px]"
            >
              Clear
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleBulkResendCredentials}
              disabled={bulkLoading}
              className="px-3 py-1.5 text-xs font-medium bg-surface text-ink border border-border hover:bg-surface-subtle rounded-md transition-colors flex items-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5 text-ink-muted" />
              <span>{bulkLoading ? "Resending..." : `Resend Credentials (${selectedIds.size})`}</span>
            </button>

            <button
              onClick={handleBulkExportExcel}
              className="px-3 py-1.5 text-xs font-semibold bg-brand text-brand-fg hover:opacity-90 rounded-md transition-colors flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export Selected to Excel</span>
            </button>
          </div>
        </div>
      )}

      {bulkFeedback && (
        <div className="p-3 bg-status-success-bg border border-status-success-border rounded-md text-xs text-status-success flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{bulkFeedback}</span>
        </div>
      )}

      {/* Candidates Data Table */}
      <div className="card-paper overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-surface-subtle border-b border-border text-ink-muted font-semibold uppercase tracking-wider text-[10px]">
                <th className="p-3 w-8 text-center">
                  <input
                    type="checkbox"
                    checked={
                      filteredCandidates.length > 0 &&
                      selectedIds.size === filteredCandidates.length
                    }
                    onChange={toggleSelectAll}
                    className="rounded-sm border-border text-brand focus:ring-brand"
                  />
                </th>
                <th className="p-3">Candidate</th>
                <th className="p-3">Job Track</th>
                <th className="p-3 text-center">Training</th>
                <th className="p-3 text-right">Best Score</th>
                <th className="p-3 text-center">Attempts</th>
                <th className="p-3 text-center">Assessment Status</th>
                <th className="p-3 text-center">Offer</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredCandidates.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-ink-muted">
                    No candidates match the selected filters or search query.
                  </td>
                </tr>
              ) : (
                filteredCandidates.map((c) => {
                  const isSelected = selectedIds.has(c.id);
                  const isAtRisk = c.attemptsCount >= 5 && !c.passed;

                  return (
                    <tr
                      key={c.id}
                      className={`hover:bg-surface-subtle/50 transition-colors cursor-pointer ${
                        isSelected ? "bg-brand/5" : ""
                      }`}
                      onClick={() => setDrawerCandidateId(c.id)}
                    >
                      {/* Checkbox */}
                      <td
                        className="p-3 text-center"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelectOne(c.id);
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          className="rounded-sm border-border text-brand focus:ring-brand"
                        />
                      </td>

                      {/* Candidate info */}
                      <td className="p-3">
                        <div className="font-semibold text-ink hover:text-brand transition-colors">
                          {c.name}
                        </div>
                        <div className="text-[11px] text-ink-muted font-mono">{c.email}</div>
                        {c.candidateId && (
                          <div className="text-[10px] text-ink-faint">ID: {c.candidateId}</div>
                        )}
                      </td>

                      {/* Track */}
                      <td className="p-3">
                        <span className="text-[11px] px-2 py-0.5 rounded-sm bg-surface-subtle border border-border text-ink-muted whitespace-nowrap">
                          {c.jobTrack?.name || "Unassigned"}
                        </span>
                      </td>

                      {/* Training */}
                      <td className="p-3 text-center">
                        <span className="font-mono text-ink font-medium whitespace-nowrap">
                          {c.completedLessons} completed
                        </span>
                      </td>

                      {/* Best score */}
                      <td className="p-3 text-right font-mono font-bold whitespace-nowrap">
                        <span
                          className={
                            c.passed
                              ? "text-emerald-700 dark:text-emerald-400"
                              : c.attemptsCount > 0
                              ? "text-red-700 dark:text-red-400"
                              : "text-ink-muted"
                          }
                        >
                          {c.bestScore}%
                        </span>
                      </td>

                      {/* Attempts count */}
                      <td className="p-3 text-center">
                        <span
                          className={`font-mono text-xs font-semibold px-2 py-0.5 rounded-sm whitespace-nowrap ${
                            isAtRisk
                              ? "bg-red-50 text-red-700 border border-red-200 font-bold dark:bg-red-950/40 dark:text-red-300"
                              : "bg-surface-subtle text-ink"
                          }`}
                        >
                          {c.attemptsCount}/5
                        </span>
                      </td>

                      {/* Status */}
                      <td className="p-3 text-center">
                        {c.passed ? (
                          <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-sm bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold uppercase whitespace-nowrap dark:bg-emerald-950/40 dark:text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            Passed
                          </span>
                        ) : isAtRisk ? (
                          <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-sm bg-red-50 text-red-800 border border-red-200 font-bold uppercase whitespace-nowrap dark:bg-red-950/40 dark:text-red-300">
                            <AlertTriangle className="w-3 h-3" />
                            Exhausted
                          </span>
                        ) : c.attemptsCount > 0 ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-sm bg-amber-50 text-amber-800 border border-amber-200 font-medium uppercase whitespace-nowrap dark:bg-amber-950/40 dark:text-amber-300">
                            In Progress
                          </span>
                        ) : (
                          <span className="text-[10px] px-2 py-0.5 rounded-sm bg-surface-subtle text-ink-muted border border-border uppercase whitespace-nowrap">
                            Not Started
                          </span>
                        )}
                      </td>

                      {/* Offer letter status */}
                      <td className="p-3 text-center whitespace-nowrap">
                        {c.offerLetter ? (
                          <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                            {c.offerLetter.acknowledgedAt ? "Acknowledged" : "Issued"}
                          </span>
                        ) : (
                          <span className="text-[10px] text-ink-faint">-</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td
                        className="p-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              if (c.attemptsCount === 0) return;
                              setResetTargetCandidate(c);
                              setIsResetOpen(true);
                            }}
                            disabled={c.attemptsCount === 0}
                            className="p-1.5 rounded-md text-ink-muted hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                            title={c.attemptsCount === 0 ? "No attempts used yet" : "Reset candidate attempts"}
                            aria-label="Reset candidate attempts"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>

                          <a
                            href={`/api/reports/pdf/${c.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-md text-ink-muted hover:text-primary hover:bg-primary-light transition-colors"
                            title="View printable PDF candidate summary"
                            aria-label="View printable PDF candidate summary"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </a>

                          <button
                            onClick={() => setDrawerCandidateId(c.id)}
                            className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-surface-subtle"
                            aria-label="Open candidate dossier"
                            title="Open candidate dossier"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Candidate Dossier Slide-over Drawer */}
      <CandidateDrawer
        isOpen={!!drawerCandidateId}
        onClose={() => setDrawerCandidateId(null)}
        candidateId={drawerCandidateId}
        companySlug={companySlug}
        onCandidateUpdated={onRefresh}
      />

      {/* Reset Attempts Dialog */}
      <ResetAttemptsModal
        isOpen={isResetOpen}
        onClose={() => {
          setIsResetOpen(false);
          setResetTargetCandidate(null);
        }}
        candidate={
          resetTargetCandidate
            ? {
                id: resetTargetCandidate.id,
                name: resetTargetCandidate.name,
                email: resetTargetCandidate.email,
                attemptsCount: resetTargetCandidate.attemptsCount,
              }
            : null
        }
        onSuccess={(id, message) => {
          setBulkFeedback(message);
          setTimeout(() => setBulkFeedback(null), 5000);
          if (onRefresh) onRefresh();
        }}
      />

      {/* Add Single Candidate Modal */}
      <AddCandidateModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        jobTracks={jobTracks}
        companySlug={companySlug}
        onSuccess={() => {
          if (onRefresh) onRefresh();
          router.refresh();
        }}
      />

      {/* CSV Bulk Import Modal */}
      <CsvBulkUploadModal
        isOpen={isCsvOpen}
        onClose={() => setIsCsvOpen(false)}
        companySlug={companySlug}
        onSuccess={() => {
          if (onRefresh) onRefresh();
          router.refresh();
        }}
      />
    </div>
  );
}
