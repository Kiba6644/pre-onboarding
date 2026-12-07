"use client";

import React, { useState } from "react";
import { Shield, ShieldAlert, CheckCircle2, ChevronDown, ChevronUp, Lock, RefreshCw, Trash2 } from "lucide-react";

interface DPDPConsentCardProps {
  companyName: string;
  onRefreshAll?: () => void;
}

export default function DPDPConsentCard({ companyName, onRefreshAll }: DPDPConsentCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showFullErasureConfirm, setShowFullErasureConfirm] = useState(false);
  const [erasureReason, setErasureReason] = useState("");
  const [isPurging, setIsPurging] = useState(false);
  const [purgeStatus, setPurgeStatus] = useState<string | null>(null);

  const handlePurgeAll = async () => {
    try {
      setIsPurging(true);
      const res = await fetch("/api/documents?action=purge_all", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: "ALL",
          reason: erasureReason || "Candidate exercised full right to erasure under DPDP Act 2023 Sec 12",
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to purge documents");

      setPurgeStatus("All personal uploaded documents have been permanently erased.");
      setShowFullErasureConfirm(false);
      if (onRefreshAll) onRefreshAll();
    } catch (err: any) {
      setPurgeStatus(`Error: ${err.message}`);
    } finally {
      setIsPurging(false);
    }
  };

  return (
    <div className="card-paper p-5 border-l-4 border-l-[var(--color-primary)] relative mb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-[var(--color-primary-light)]/40 text-[var(--color-primary)] shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold tracking-tight text-ink">
                Digital Personal Data Protection Act, 2023 (DPDP Act) Notice
              </h2>
              <span className="text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                Consent Active
              </span>
            </div>
            <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
              Your personal identifiers and documents are processed strictly for employment
              pre-onboarding verification by {companyName}. Stored securely with isolated private storage,
              role-restricted access, and cryptographic ID masking.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-xs font-medium text-[var(--color-primary)] hover:underline flex items-center gap-1 shrink-0 self-start sm:self-auto"
        >
          <span>{isExpanded ? "Hide Rights & Policy" : "View Your Rights"}</span>
          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {purgeStatus && (
        <div className="mt-3 p-2.5 rounded bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {purgeStatus}
        </div>
      )}

      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-stone-200 text-xs text-ink-muted space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-ink">
                <Lock className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                <span>Purpose Limitation</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Collected exclusively to fulfill statutory onboarding compliance and KYC identification.
                Never sold or shared with third-party advertisers.
              </p>
            </div>

            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-ink">
                <ShieldAlert className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                <span>Section 12: Right to Erasure</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                You possess the statutory right to withdraw consent and request immediate permanent
                erasure of all uploaded identity documents.
              </p>
            </div>

            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-ink">
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                <span>Security & Masking</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Aadhaar and PAN details are automatically masked in portal interfaces, and all verification
                records are protected by encrypted, time-limited access controls.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-ink-muted">
              Data Fiduciary: <strong className="text-ink">{companyName}</strong> • Onboarding Operations
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
