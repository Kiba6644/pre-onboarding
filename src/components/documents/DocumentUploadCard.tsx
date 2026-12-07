"use client";

import React, { useState, useRef, DragEvent, ChangeEvent } from "react";
import {
  Upload,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileText,
  Download,
  Trash2,
  RefreshCw,
  ShieldCheck,
  XCircle,
  Eye,
} from "lucide-react";
import { CandidateDocumentItem } from "@/lib/dal/documents";

interface DocumentUploadCardProps {
  document: CandidateDocumentItem;
  companySlug: string;
  onRefresh: () => void;
}

export default function DocumentUploadCard({
  document,
  companySlug,
  onRefresh,
}: DocumentUploadCardProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showErasureConfirm, setShowErasureConfirm] = useState(false);
  const [erasureReason, setErasureReason] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Client-side quick binary signature check
  const verifyFileSignatureClient = async (file: File): Promise<{ valid: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (!reader.result || !(reader.result instanceof ArrayBuffer)) {
          resolve({ valid: false, error: "Unable to inspect file binary header." });
          return;
        }
        const bytes = new Uint8Array(reader.result.slice(0, 5));

        // PDF: %PDF- (25 50 44 46 2d)
        if (
          bytes[0] === 0x25 &&
          bytes[1] === 0x50 &&
          bytes[2] === 0x44 &&
          bytes[3] === 0x46 &&
          bytes[4] === 0x2d
        ) {
          resolve({ valid: true });
          return;
        }

        // JPEG: FF D8 FF
        if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
          resolve({ valid: true });
          return;
        }

        // PNG: 89 50 4E 47
        if (
          bytes[0] === 0x89 &&
          bytes[1] === 0x50 &&
          bytes[2] === 0x4e &&
          bytes[3] === 0x47
        ) {
          resolve({ valid: true });
          return;
        }

        resolve({
          valid: false,
          error:
            "Invalid file format: File header does not match genuine PDF (%PDF-), JPEG, or PNG signatures. Forged extensions are rejected.",
        });
      };
      reader.onerror = () => resolve({ valid: false, error: "Error reading file." });
      reader.readAsArrayBuffer(file.slice(0, 8));
    });
  };

  const handleUploadFile = async (file: File) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    // Max size: 15MB
    if (file.size > 15 * 1024 * 1024) {
      setErrorMessage("File exceeds the maximum permitted size of 15MB.");
      return;
    }

    // Client-side signature check
    const sigCheck = await verifyFileSignatureClient(file);
    if (!sigCheck.valid) {
      setErrorMessage(sigCheck.error || "Invalid file format.");
      return;
    }

    try {
      setIsUploading(true);
      setUploadProgress(15);

      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentTypeId", document.documentTypeId);

      // Simulated smooth progress while awaiting upload
      const progressTimer = setInterval(() => {
        setUploadProgress((prev) => (prev < 90 ? prev + 15 : prev));
      }, 150);

      const response = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });

      clearInterval(progressTimer);
      setUploadProgress(100);

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to upload document.");
      }

      setSuccessMessage(
        `Uploaded successfully! Version ${data.document?.version || document.version + 1} is now submitted for review.`
      );
      setTimeout(() => {
        setIsUploading(false);
        setUploadProgress(0);
        onRefresh();
      }, 750);
    } catch (err: any) {
      setIsUploading(false);
      setUploadProgress(0);
      setErrorMessage(err.message || "An error occurred while uploading.");
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleUploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleUploadFile(e.target.files[0]);
    }
  };

  const handleEraseDocument = async () => {
    if (!document.id) return;
    try {
      setIsDeleting(true);
      const res = await fetch("/api/documents", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: document.id,
          reason: erasureReason || "Candidate request under DPDP Act 2023 Section 12",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erasure failed.");
      }

      setShowErasureConfirm(false);
      setSuccessMessage("Document permanently erased in compliance with DPDP Act 2023.");
      onRefresh();
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to erase document.");
    } finally {
      setIsDeleting(false);
    }
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "0 KB";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Status Badge Rendering
  const renderStatusBadge = () => {
    switch (document.status) {
      case "VERIFIED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Verified
          </span>
        );
      case "UPLOADED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
            <Clock className="w-3.5 h-3.5" />
            Under Review (v{document.version})
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            Rejected (Action Required)
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-stone-100 text-stone-600 border border-stone-200">
            <Clock className="w-3.5 h-3.5" />
            Not Uploaded
          </span>
        );
    }
  };

  return (
    <div className="card-paper p-6 relative transition-all duration-200 hover:shadow-sm">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold tracking-tight text-ink">
              {document.label}
            </h3>
            {document.required ? (
              <span className="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-100">
                Required
              </span>
            ) : (
              <span className="text-[11px] font-medium text-stone-500 bg-stone-100 px-2 py-0.5 rounded">
                Optional
              </span>
            )}
          </div>
          <p className="text-xs text-ink-muted">
            {document.isSensitiveId
              ? "Confidential ID proof. Protected under DPDP Act 2023 with cryptographic masking."
              : "Official verification document (PDF, JPEG, or PNG up to 15MB)."}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {renderStatusBadge()}
        </div>
      </div>

      {/* Rejection Alert Box */}
      {document.status === "REJECTED" && (
        <div className="mb-4 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1.5">
          <div className="flex items-center gap-2 font-medium text-rose-800">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>Document Rejected by Reviewing Manager</span>
          </div>
          <p className="pl-6 text-rose-700">
            <span className="font-semibold">Reason:</span>{" "}
            {document.reviewNote || "Document is blurry or incomplete. Please re-upload a legible copy."}
          </p>
          <p className="pl-6 text-[11px] text-rose-600 italic">
            Please review the reason above and drag or choose a corrected replacement document below.
          </p>
        </div>
      )}

      {/* Error Message Box */}
      {errorMessage && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <XCircle className="w-4 h-4 text-red-500 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-red-500 hover:text-red-700 text-sm font-bold ml-2"
          >
            &times;
          </button>
        </div>
      )}

      {/* Success Message Box */}
      {successMessage && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Current File Information Row (if uploaded or verified) */}
      {document.status !== "NOT_UPLOADED" && document.fileName && (
        <div className="mb-4 p-3.5 rounded-lg bg-stone-50 border border-stone-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-white border border-stone-200 flex items-center justify-center text-ink-muted">
              <FileText className="w-4 h-4 text-[var(--color-primary)]" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink truncate max-w-[240px] sm:max-w-xs">
                {document.fileName}
              </p>
              <p className="text-[11px] text-ink-muted flex items-center gap-2">
                <span>{formatFileSize(document.fileSize)}</span>
                <span>•</span>
                <span className="font-medium text-ink">v{document.version}</span>
                {document.updatedAt && (
                  <>
                    <span>•</span>
                    <span>{new Date(document.updatedAt).toLocaleDateString()}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {document.downloadUrl && (
              <a
                href={document.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5 text-ink"
                title="Download verified copy with short-lived secure token"
              >
                <Download className="w-3.5 h-3.5" />
                <span>View & Download</span>
              </a>
            )}

            {/* Candidate DPDP Right to Erasure */}
            <button
              onClick={() => setShowErasureConfirm(true)}
              className="text-stone-400 hover:text-rose-600 p-1.5 rounded transition-colors"
              title="Request Document Erasure (DPDP Act 2023 Sec 12)"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Drag & Drop Upload Zone */}
      {(!document.status ||
        document.status === "NOT_UPLOADED" ||
        document.status === "REJECTED" ||
        document.status === "UPLOADED") && (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-lg p-5 text-center cursor-pointer transition-colors duration-150 ${
            isDragging
              ? "border-[var(--color-primary)] bg-[var(--color-primary-light)]/20"
              : "border-stone-200 hover:border-stone-300 bg-stone-50/50 hover:bg-stone-50"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            onChange={handleFileInputChange}
            className="hidden"
          />

          {isUploading ? (
            <div className="space-y-3 py-2 max-w-xs mx-auto">
              <div className="flex justify-between text-xs text-ink-muted">
                <span className="flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--color-primary)]" />
                  Verifying format & uploading...
                </span>
                <span className="font-semibold text-ink">{uploadProgress}%</span>
              </div>
              <div className="w-full bg-stone-200 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-[var(--color-primary)] h-1.5 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="mx-auto w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center text-stone-600 mb-1">
                <Upload className="w-4 h-4 text-[var(--color-primary)]" />
              </div>
              <p className="text-xs font-medium text-ink">
                {document.status === "REJECTED"
                  ? "Click to choose or drag & drop replacement document"
                  : document.status === "UPLOADED"
                  ? "Click or drag to upload a revised version (v" + (document.version + 1) + ")"
                  : "Click or drag & drop document here"}
              </p>
              <p className="text-[11px] text-ink-muted">
                PDF, JPEG, or PNG files up to 15 MB
              </p>
            </div>
          )}
        </div>
      )}

      {/* Erasure Confirmation Modal (DPDP Act 2023) */}
      {showErasureConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-surface rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 border border-border">
            <div className="flex items-center gap-2.5 text-rose-700">
              <div className="p-2 rounded-full bg-rose-100">
                <ShieldCheck className="w-5 h-5 text-rose-600" />
              </div>
              <h4 className="text-base font-bold tracking-tight text-ink">
                DPDP Act 2023: Right to Erasure
              </h4>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              Under Section 12 of the Digital Personal Data Protection Act, 2023, you have
              the right to request erasure of your personal data. Erasing this document will
              permanently purge the stored file and record from our secure servers.
            </p>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-ink-muted uppercase">
                Reason for erasure (optional):
              </label>
              <input
                type="text"
                value={erasureReason}
                onChange={(e) => setErasureReason(e.target.value)}
                placeholder="e.g. Uploaded incorrect file or privacy revocation"
                className="w-full text-xs p-2.5 rounded-lg border border-stone-200 focus:outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowErasureConfirm(false)}
                className="btn-secondary text-xs px-3 py-2"
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleEraseDocument}
                disabled={isDeleting}
                className="text-xs px-3 py-2 rounded-lg bg-rose-600 text-white font-medium hover:bg-rose-700 transition-colors flex items-center gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Erasing...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    Confirm Permanent Erasure
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
