"use client";

import React, { useState, useRef } from "react";
import {
  X,
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Loader2,
  AlertTriangle,
} from "lucide-react";

interface CsvBulkUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  companySlug: string;
  onSuccess: () => void;
}

export default function CsvBulkUploadModal({
  isOpen,
  onClose,
  companySlug,
  onSuccess,
}: CsvBulkUploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [csvContent, setCsvContent] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<any | null>(null);

  const [loading, setLoading] = useState(false);
  const [commitLoading, setCommitLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [commitResult, setCommitResult] = useState<any | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setPreviewData(null);
    setCommitResult(null);

    const picked = e.target.files?.[0];
    if (!picked) return;

    if (!picked.name.endsWith(".csv")) {
      setError("Please select a valid CSV file.");
      return;
    }

    setFile(picked);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvContent(text);
      runPreview(text);
    };
    reader.readAsText(picked);
  };

  const runPreview = async (text: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/candidates/csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview", csvContent: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Preview validation failed");
      setPreviewData(data);
    } catch (err: any) {
      setError(err.message || "Failed to validate CSV");
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    const validRowsToCommit =
      previewData?.validRows ||
      (previewData?.rows
        ? previewData.rows.filter((r: any) => r.isValid).map((r: any) => r.data)
        : []);

    if (!validRowsToCommit || validRowsToCommit.length === 0) return;

    setCommitLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/candidates/csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "commit",
          validRows: validRowsToCommit,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Commit failed");

      setCommitResult(data);
      setTimeout(() => {
        onSuccess();
      }, 1500);
    } catch (err: any) {
      setError(err.message || "Failed to commit valid candidates");
    } finally {
      setCommitLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="bg-surface border border-border rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-fade-in-up">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-surface-subtle">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            <h3 className="text-lg font-bold tracking-tight text-ink">CSV Bulk Candidate Import</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-ink-muted hover:text-ink rounded-lg hover:bg-surface transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Step 1: Download Template */}
          <div className="p-4 rounded-lg bg-surface-subtle border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold text-ink">Need the bulk import template?</h4>
              <p className="text-[11px] text-ink-muted">
                Download the standardized CSV format with columns: Name, Email, Phone, Candidate ID, Job Track, Joining Date.
              </p>
            </div>
            <a
              href="/api/candidates/csv"
              download
              className="px-3.5 py-2 text-xs font-semibold rounded-md border border-border bg-surface hover:bg-surface-subtle text-ink inline-flex items-center gap-1.5 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Template</span>
            </a>
          </div>

          {/* Step 2: Upload CSV */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-border hover:border-primary/50 p-6 rounded-xl text-center cursor-pointer transition-colors bg-surface-subtle/50 hover:bg-surface-subtle"
            >
              <Upload className="w-8 h-8 text-ink-muted mx-auto mb-2" />
              <p className="text-xs font-semibold text-ink">
                {file ? file.name : "Click to select a candidate CSV file"}
              </p>
              <p className="text-[11px] text-ink-muted mt-0.5">
                Supports row-level pre-validation before committing accounts.
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading && (
            <div className="py-8 text-center space-y-2">
              <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto" />
              <p className="text-xs text-ink-muted">Validating candidate rows...</p>
            </div>
          )}

          {/* Validation Preview */}
          {previewData && (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-lg bg-surface-subtle border border-border">
                  <span className="text-[10px] font-mono uppercase text-ink-muted block">Total Rows</span>
                  <span className="text-lg font-bold text-ink">{previewData.totalRows}</span>
                </div>
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                  <span className="text-[10px] font-mono uppercase text-emerald-800 dark:text-emerald-300 block">Valid Rows</span>
                  <span className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                    {previewData.validCount}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                  <span className="text-[10px] font-mono uppercase text-amber-800 dark:text-amber-300 block">Errors / Duplicates</span>
                  <span className="text-lg font-bold text-amber-700 dark:text-amber-400">
                    {previewData.errorCount ?? previewData.invalidCount ?? 0}
                  </span>
                </div>
              </div>

              {previewData.errors && previewData.errors.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50/50 border border-amber-200 dark:border-amber-900/40 max-h-40 overflow-y-auto space-y-1.5 text-xs text-amber-900 dark:text-amber-300">
                  <div className="font-semibold flex items-center gap-1 text-[11px] uppercase tracking-wider">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    <span>Row-Level Issues:</span>
                  </div>
                  {previewData.errors.map((err: any, i: number) => (
                    <div key={i} className="text-[11px] font-mono pl-4">
                      Row {err.row}: {err.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {commitResult && (
            <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-300 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Successfully imported {commitResult.createdCount} candidates!</span>
              </div>
              <p className="text-[11px] text-emerald-800 dark:text-emerald-400">
                Credentials emails have been queued and dispatched.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border bg-surface-subtle flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-ink-muted hover:text-ink rounded-lg border border-border hover:bg-surface transition-colors"
          >
            Close
          </button>

          {previewData && previewData.validCount > 0 && !commitResult && (
            <button
              onClick={handleCommit}
              disabled={commitLoading}
              className="px-5 py-2 text-xs font-semibold text-white bg-primary hover:bg-primary-hover rounded-lg transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              {commitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Commit {previewData.validCount} Valid Candidates</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
