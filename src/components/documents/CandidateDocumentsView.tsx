"use client";

import React, { useState } from "react";
import {
  FileCheck,
  Clock,
  AlertCircle,
  Shield,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Building2,
  RefreshCw,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { CandidateDocumentItem } from "@/lib/dal/documents";
import DocumentUploadCard from "@/components/documents/DocumentUploadCard";
import DPDPConsentCard from "@/components/documents/DPDPConsentCard";
import Link from "next/link";

interface CandidateDocumentsViewProps {
  companySlug: string;
  companyName: string;
  candidateName: string;
  candidateEmail: string;
  initialDocuments: CandidateDocumentItem[];
  initialStats: {
    totalRequired: number;
    uploadedCount: number;
    verifiedCount: number;
    rejectedCount: number;
    pendingCount: number;
    allRequiredVerified: boolean;
  };
}

export default function CandidateDocumentsView({
  companySlug,
  companyName,
  candidateName,
  candidateEmail,
  initialDocuments,
  initialStats,
}: CandidateDocumentsViewProps) {
  const [documents, setDocuments] = useState<CandidateDocumentItem[]>(initialDocuments);
  const [stats, setStats] = useState(initialStats);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<"ALL" | "REQUIRED" | "OPTIONAL">("ALL");

  const refreshDocuments = async () => {
    try {
      setIsRefreshing(true);
      const res = await fetch("/api/documents");
      if (!res.ok) throw new Error("Failed to refresh document status");
      const data = await res.json();
      setDocuments(data.documents);
      setStats(data.stats);
    } catch (err) {
      console.error("Refresh error:", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const filteredDocuments = documents.filter((doc) => {
    if (activeTab === "REQUIRED") return doc.required;
    if (activeTab === "OPTIONAL") return !doc.required;
    return true;
  });

  return (
    <div className="space-y-8 max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      {/* Top Banner / Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-xs text-ink-muted mb-1">
            <Link
              href={`/c/${companySlug}/dashboard`}
              className="hover:text-[var(--color-primary)] transition-colors"
            >
              {companyName}
            </Link>
            <span>/</span>
            <span className="text-ink font-medium">Document Collection</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Document Collection & Verification
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/c/${companySlug}/offer`}
            className="btn-secondary text-xs px-3 py-2 flex items-center gap-1.5 text-ink"
          >
            <FileText className="w-3.5 h-3.5 text-[var(--color-primary)]" />
            <span>View Offer Letter</span>
            <ArrowRight className="w-3 h-3 text-stone-400" />
          </Link>

          <button
            onClick={refreshDocuments}
            disabled={isRefreshing}
            className="btn-secondary text-xs px-3 py-2 flex items-center gap-1.5 text-ink"
            title="Reload checklist"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* DPDP Act 2023 Consent Notice */}
      <DPDPConsentCard companyName={companyName} onRefreshAll={refreshDocuments} />

      {/* Progress & Stat Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card-paper p-4 border-l-3 border-l-stone-300">
          <p className="text-[11px] font-medium text-ink-muted uppercase tracking-wider">
            Required Documents
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold tracking-tight text-ink font-mono">
              {stats.totalRequired}
            </span>
            <span className="text-xs text-ink-muted">total</span>
          </div>
        </div>

        <div className="card-paper p-4 border-l-3 border-l-emerald-500">
          <p className="text-[11px] font-medium text-emerald-800 uppercase tracking-wider">
            Verified
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold tracking-tight text-emerald-700 font-mono">
              {stats.verifiedCount}
            </span>
            <span className="text-xs text-emerald-600">approved</span>
          </div>
        </div>

        <div className="card-paper p-4 border-l-3 border-l-sky-500">
          <p className="text-[11px] font-medium text-sky-800 uppercase tracking-wider">
            Under Review
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold tracking-tight text-sky-700 font-mono">
              {stats.uploadedCount}
            </span>
            <span className="text-xs text-sky-600">awaiting review</span>
          </div>
        </div>

        <div className="card-paper p-4 border-l-3 border-l-rose-500">
          <p className="text-[11px] font-medium text-rose-800 uppercase tracking-wider">
            Action Required
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold tracking-tight text-rose-700 font-mono">
              {stats.rejectedCount}
            </span>
            <span className="text-xs text-rose-600">rejected</span>
          </div>
        </div>
      </div>

      {/* All Verified Celebration Card */}
      {stats.allRequiredVerified && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-emerald-900">
                All Required Documents Verified!
              </h3>
              <p className="text-xs text-emerald-700 mt-0.5">
                Every mandatory document has been reviewed and verified by HR operations.
              </p>
            </div>
          </div>
          <Link
            href={`/c/${companySlug}/offer`}
            className="btn-primary text-xs px-3.5 py-2 shrink-0 bg-emerald-700 hover:bg-emerald-800 text-white"
          >
            Review Offer Letter
          </Link>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center justify-between border-b border-stone-200 pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("ALL")}
            className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
              activeTab === "ALL"
                ? "bg-stone-200 text-ink font-semibold"
                : "text-ink-muted hover:text-ink hover:bg-stone-100"
            }`}
          >
            All Documents ({documents.length})
          </button>
          <button
            onClick={() => setActiveTab("REQUIRED")}
            className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
              activeTab === "REQUIRED"
                ? "bg-stone-200 text-ink font-semibold"
                : "text-ink-muted hover:text-ink hover:bg-stone-100"
            }`}
          >
            Required Only ({documents.filter((d) => d.required).length})
          </button>
          <button
            onClick={() => setActiveTab("OPTIONAL")}
            className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
              activeTab === "OPTIONAL"
                ? "bg-stone-200 text-ink font-semibold"
                : "text-ink-muted hover:text-ink hover:bg-stone-100"
            }`}
          >
            Optional ({documents.filter((d) => !d.required).length})
          </button>
        </div>
      </div>

      {/* Document Upload Cards List */}
      <div className="space-y-4">
        {filteredDocuments.map((doc) => (
          <DocumentUploadCard
            key={doc.documentTypeId}
            document={doc}
            companySlug={companySlug}
            onRefresh={refreshDocuments}
          />
        ))}
      </div>
    </div>
  );
}
