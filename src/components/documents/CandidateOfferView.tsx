"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  FileText,
  Download,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowLeft,
  Calendar,
  Building,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { FormattedOfferLetter } from "@/lib/dal/offers";

interface CandidateOfferViewProps {
  companySlug: string;
  companyName: string;
  candidateName: string;
  candidateEmail: string;
  candidateJoiningDate?: string | null;
  jobTrackName?: string | null;
  initialOffer: FormattedOfferLetter | null;
}

export default function CandidateOfferView({
  companySlug,
  companyName,
  candidateName,
  candidateEmail,
  candidateJoiningDate,
  jobTrackName,
  initialOffer,
}: CandidateOfferViewProps) {
  const [offer, setOffer] = useState<FormattedOfferLetter | null>(initialOffer);
  const [hasAcknowledgedConsent, setHasAcknowledgedConsent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleAcknowledge = async () => {
    if (!offer) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      setIsSubmitting(true);
      const res = await fetch("/api/offers/acknowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId: offer.id }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to acknowledge offer letter.");
      }

      setOffer(data.offer);
      setSuccessMessage("Thank you! You have successfully acknowledged receipt of your offer letter.");
    } catch (err: any) {
      setErrorMessage(err.message || "An error occurred while acknowledging the offer.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      {/* Header and Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-xs text-ink-muted mb-1">
            <Link
              href={`/c/${companySlug}/documents`}
              className="hover:text-[var(--color-primary)] transition-colors flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Document Verification</span>
            </Link>
            <span>/</span>
            <span className="text-ink font-medium">Offer Letter</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Employment Offer Letter
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Issued to <strong className="text-ink">{candidateName}</strong> ({candidateEmail})
          </p>
        </div>

        {candidateJoiningDate && (
          <div className="card-paper px-4 py-2 flex items-center gap-2 self-start sm:self-auto border-stone-200">
            <Calendar className="w-4 h-4 text-[var(--color-primary)]" />
            <div className="text-left">
              <p className="text-[10px] text-ink-muted uppercase tracking-wider font-semibold">
                Joining Date
              </p>
              <p className="text-xs font-semibold text-ink">
                {new Date(candidateJoiningDate).toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Messages */}
      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Case 1: No Offer Letter Uploaded Yet */}
      {!offer ? (
        <div className="card-paper p-10 text-center space-y-4 max-w-xl mx-auto my-8">
          <div className="w-14 h-14 rounded-full bg-stone-100 flex items-center justify-center mx-auto text-stone-500">
            <Clock className="w-7 h-7 text-[var(--color-primary)]" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold tracking-tight text-ink">
              Offer Letter Being Prepared
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Your official offer letter is currently being generated and reviewed by the {companyName}{" "}
              HR team. Ensure you have submitted all required verification documents.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href={`/c/${companySlug}/documents`}
              className="inline-flex items-center gap-2 text-xs px-5 py-2.5 font-semibold text-white bg-[var(--color-primary)] hover:opacity-90 rounded-lg shadow-xs transition-all"
            >
              <FileText className="w-4 h-4" />
              <span>Check Document Checklist</span>
            </Link>
          </div>
        </div>
      ) : (
        /* Case 2: Offer Letter Issued */
        <div className="space-y-6">
          {/* Metadata Bar */}
          <div className="card-paper p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[var(--color-primary-light)]/40 flex items-center justify-center text-[var(--color-primary)] shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-ink">{offer.fileName}</h3>
                  <span className="text-[11px] font-semibold bg-stone-100 text-ink-muted px-2 py-0.5 rounded border border-stone-200">
                    Version {offer.version}
                  </span>
                </div>
                <p className="text-xs text-ink-muted mt-0.5 flex items-center gap-2">
                  <span>{formatFileSize(offer.fileSize)}</span>
                  <span>•</span>
                  <span>Issued on {new Date(offer.uploadedAt).toLocaleDateString()}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <a
                href={offer.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary text-xs px-4 py-2 flex items-center gap-2 text-ink"
              >
                <Download className="w-4 h-4 text-[var(--color-primary)]" />
                <span>Download PDF</span>
              </a>
            </div>
          </div>

          {/* Embedded PDF Viewer */}
          <div className="card-paper p-4 overflow-hidden">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-stone-200">
              <span className="text-xs font-bold tracking-tight text-ink">
                Document Preview
              </span>
              <span className="text-[11px] text-ink-muted">
                Protected view via short-lived signed stream token
              </span>
            </div>
            <div className="w-full h-[600px] bg-stone-100 rounded-lg border border-stone-200 overflow-hidden">
              <iframe
                src={`${offer.downloadUrl}#toolbar=0`}
                title="Offer Letter PDF"
                className="w-full h-full border-0"
              />
            </div>
          </div>

          {/* Acknowledgment Card */}
          <div className="card-paper p-6 border-l-4 border-l-[var(--color-primary)]">
            {offer.acknowledgedAt ? (
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-full bg-emerald-100 text-emerald-600 shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-bold tracking-tight text-emerald-900">
                    Receipt Acknowledged
                  </h4>
                  <p className="text-xs text-emerald-700 leading-relaxed">
                    You acknowledged receipt of this offer letter on{" "}
                    <strong>
                      {new Date(offer.acknowledgedAt).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </strong>
                    . A copy of your acknowledgment has been logged in the audit registry.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold tracking-tight text-ink flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[var(--color-primary)]" />
                    <span>Candidate Acknowledgment</span>
                  </h4>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Please review the offer letter above. Once you have read and understood the
                    terms and conditions of employment, check the box below to record your formal
                    receipt acknowledgment.
                  </p>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-lg bg-stone-50 border border-stone-200">
                  <input
                    id="acknowledgeConsent"
                    type="checkbox"
                    checked={hasAcknowledgedConsent}
                    onChange={(e) => setHasAcknowledgedConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[var(--color-primary)] focus:ring-[var(--color-primary)] cursor-pointer"
                  />
                  <label
                    htmlFor="acknowledgeConsent"
                    className="text-xs text-ink cursor-pointer leading-relaxed select-none"
                  >
                    I, <strong>{candidateName}</strong>, hereby acknowledge that I have received,
                    reviewed, and understood this Employment Offer Letter (Version {offer.version})
                    issued by <strong>{companyName}</strong>.
                  </label>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleAcknowledge}
                    disabled={!hasAcknowledgedConsent || isSubmitting}
                    className="btn-primary text-xs px-5 py-2.5 flex items-center gap-2 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Recording Acknowledgment...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Acknowledge Receipt & Accept</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
