"use client";

import { useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  Download,
  ExternalLink,
  Calendar,
  Layers,
  CheckCircle2,
  Check,
} from "lucide-react";

interface ReportsExportCenterProps {
  candidates: Array<{ id: string; name: string; email: string; jobTrack?: { name: string } | null }>;
  jobTracks: Array<{ id: string; name: string }>;
  companySlug: string;
}

export default function ReportsExportCenter({
  candidates,
  jobTracks,
  companySlug,
}: ReportsExportCenterProps) {
  // Excel Export State
  const [excelTrack, setExcelTrack] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // PDF Export State
  const [selectedCandidateId, setSelectedCandidateId] = useState(
    candidates[0]?.id || ""
  );

  function getExcelDownloadUrl() {
    const params = new URLSearchParams();
    if (excelTrack !== "ALL") params.append("jobTrackId", excelTrack);
    if (dateFrom) params.append("dateFrom", dateFrom);
    if (dateTo) params.append("dateTo", dateTo);
    const qs = params.toString();
    return `/api/reports/excel${qs ? `?${qs}` : ""}`;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 1. Multi-Tab Excel Workbook Export */}
      <div className="card-paper p-6 flex flex-col justify-between space-y-6">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
              <FileSpreadsheet className="w-6 h-6 text-emerald-700" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-ink">
                Candidates Excel Workbook Export
              </h2>
              <p className="text-xs text-ink-muted">
                Export complete candidate progress, assessment scores, and attempt logs.
              </p>
            </div>
          </div>

          <div className="p-3.5 bg-surface-subtle border border-border-subtle rounded-md text-xs space-y-2">
            <div className="font-semibold text-ink flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-brand" />
              <span>Multi-Tab Formatted Structure (.xlsx):</span>
            </div>
            <ul className="space-y-1 text-ink-muted pl-4 list-disc text-[11px]">
              <li>
                <strong>Sheet 1 (&ldquo;Candidates Summary&rdquo;):</strong> Candidate Name, Email, Track, Training Progress %, Best Assessment Score %, Attempts Used, Status (Passed/Failed), Docs Verified, Offer Status, Joining Date.
              </li>
              <li>
                <strong>Sheet 2 (&ldquo;Assessment Attempts Detail&rdquo;):</strong> Candidate Name, Attempt #, Started At, Submitted At, Duration, Score %, Passed/Failed, Status, AI Grading Feedback.
              </li>
            </ul>
          </div>

          {/* Filters */}
          <div className="space-y-3 pt-2">
            <div>
              <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                Filter by Job Track
              </label>
              <select
                value={excelTrack}
                onChange={(e) => setExcelTrack(e.target.value)}
                className="w-full text-xs p-2 rounded-md border border-border bg-surface text-ink focus:outline-hidden focus:ring-1 focus:ring-brand"
              >
                <option value="ALL">All Job Tracks ({jobTracks.length})</option>
                {jobTracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Enrolled From
                </label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full text-xs p-1.5 rounded-md border border-border bg-surface text-ink focus:outline-hidden focus:ring-1 focus:ring-brand"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Enrolled To
                </label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full text-xs p-1.5 rounded-md border border-border bg-surface text-ink focus:outline-hidden focus:ring-1 focus:ring-brand"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-border">
          <a
            href={getExcelDownloadUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-2.5 px-4 text-xs font-bold text-white bg-brand hover:opacity-95 rounded-md transition-all flex items-center justify-center gap-2 shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>Generate &amp; Download Excel Workbook (.xlsx)</span>
          </a>
        </div>
      </div>

      {/* 2. Executive Candidate Dossier (PDF / Printable HTML) */}
      <div className="card-paper p-6 flex flex-col justify-between space-y-6">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-blue-50 text-blue-800 border border-blue-200">
              <FileText className="w-6 h-6 text-blue-700" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-ink">
                Executive Candidate Summary Dossier
              </h2>
              <p className="text-xs text-ink-muted">
                Printable corporate PDF summary for onboarding committee &amp; HR records.
              </p>
            </div>
          </div>

          <div className="p-3.5 bg-surface-subtle border border-border-subtle rounded-md text-xs space-y-2">
            <div className="font-semibold text-ink flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-status-success" />
              <span>Dossier Sections Included:</span>
            </div>
            <ul className="space-y-1 text-ink-muted pl-4 list-disc text-[11px]">
              <li>Company branding, logo, and verified candidate profile bio</li>
              <li>Training curriculum &amp; individual lesson completion ledger</li>
              <li>Full assessment attempt history with section scores &amp; AI remarks</li>
              <li>Document compliance matrix (PAN, Aadhaar, marks cards, etc.)</li>
              <li>Offer letter sign-off status &amp; corporate audit reference</li>
            </ul>
          </div>

          <div className="pt-2">
            <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
              Select Candidate
            </label>
            <select
              value={selectedCandidateId}
              onChange={(e) => setSelectedCandidateId(e.target.value)}
              className="w-full text-xs p-2 rounded-md border border-border bg-surface text-ink focus:outline-hidden focus:ring-1 focus:ring-brand font-medium"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.email} ({c.jobTrack?.name || "General"})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-4 border-t border-border flex flex-col sm:flex-row gap-2.5">
          <a
            href={selectedCandidateId ? `/api/reports/pdf/${selectedCandidateId}` : "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-2.5 px-4 text-xs font-bold text-ink bg-surface border border-border hover:bg-surface-subtle rounded-md transition-colors flex items-center justify-center gap-2"
          >
            <ExternalLink className="w-4 h-4 text-brand" />
            <span>Open &amp; Print Dossier</span>
          </a>

          <a
            href={
              selectedCandidateId
                ? `/api/reports/pdf/${selectedCandidateId}?download=true`
                : "#"
            }
            className="py-2.5 px-4 text-xs font-bold text-white bg-brand hover:opacity-95 rounded-md transition-all flex items-center justify-center gap-2 shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF</span>
          </a>
        </div>
      </div>
    </div>
  );
}
