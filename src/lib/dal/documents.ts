import { prisma } from "@/lib/db";
import {
  getStorageProvider,
  validateMagicBytes,
  generateSignedDownloadToken,
  maskAadhaar,
  maskPAN,
} from "@/lib/storage/service";
import { logAudit } from "@/lib/audit";
import { sendEmail } from "@/lib/email/service";
import { assertTenantScope } from "@/lib/dal/tenant";

export const DEFAULT_DOCUMENT_DEFINITIONS = [
  { key: "PAN_CARD", label: "PAN Card", required: true },
  { key: "AADHAAR_CARD", label: "Aadhaar Card", required: true },
  { key: "10TH_MARKS_CARD", label: "10th Marks Card", required: true },
  { key: "12TH_MARKS_CARD", label: "12th Marks Card", required: true },
  { key: "PRESENT_ADDRESS_PROOF", label: "Present Address Proof", required: true },
  { key: "PERMANENT_ADDRESS_PROOF", label: "Permanent Address Proof", required: true },
  { key: "VOTER_ID", label: "Voter ID", required: false },
  { key: "DRIVING_LICENSE", label: "Driving License", required: false },
];

/**
 * Ensures a company has all default document types seeded.
 */
export async function ensureDefaultDocumentTypes(companyId: string) {
  assertTenantScope(companyId);

  const existingTypes = await prisma.documentType.findMany({
    where: { companyId },
  });

  const existingKeys = new Set(existingTypes.map((t) => t.key));

  for (const docDef of DEFAULT_DOCUMENT_DEFINITIONS) {
    if (!existingKeys.has(docDef.key)) {
      await prisma.documentType.create({
        data: {
          companyId,
          key: docDef.key,
          label: docDef.label,
          required: docDef.required,
        },
      });
    }
  }

  return await prisma.documentType.findMany({
    where: { companyId },
    orderBy: { createdAt: "asc" },
  });
}

export interface CandidateDocumentItem {
  id: string | null;
  documentTypeId: string;
  key: string;
  label: string;
  required: boolean;
  status: "NOT_UPLOADED" | "UPLOADED" | "VERIFIED" | "REJECTED";
  fileKey: string | null;
  fileName: string | null;
  fileSize: number | null;
  mimeType: string | null;
  version: number;
  reviewedBy: string | null;
  reviewNote: string | null;
  reviewedAt: Date | null;
  updatedAt: Date | null;
  downloadUrl?: string;
  isSensitiveId?: boolean;
}

/**
 * Retrieves the full checklist of document requirements for a candidate.
 * Includes status chips, version info, signed download URLs, and review notes.
 */
export async function listCandidateDocuments(
  userId: string,
  companyId?: string
): Promise<{
  documents: CandidateDocumentItem[];
  stats: {
    totalRequired: number;
    uploadedCount: number;
    verifiedCount: number;
    rejectedCount: number;
    pendingCount: number;
    allRequiredVerified: boolean;
  };
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { company: true },
  });

  if (!user) {
    throw new Error("Candidate not found.");
  }

  const effectiveCompanyId = companyId || user.companyId;
  if (!effectiveCompanyId) {
    throw new Error("User does not belong to a valid tenant organization.");
  }

  // Ensure default document types exist
  const documentTypes = await ensureDefaultDocumentTypes(effectiveCompanyId);

  // Fetch candidate's current documents
  const candidateDocs = await prisma.candidateDocument.findMany({
    where: { userId },
    include: { documentType: true },
  });

  const docsMap = new Map<string, (typeof candidateDocs)[0]>();
  for (const doc of candidateDocs) {
    docsMap.set(doc.documentTypeId, doc);
  }

  const documents: CandidateDocumentItem[] = documentTypes.map((type) => {
    const existing = docsMap.get(type.id);
    let downloadUrl: string | undefined;

    if (existing && existing.fileKey) {
      const token = generateSignedDownloadToken({
        fileKey: existing.fileKey,
        bucket: "documents",
        userId: user.id,
        companyId: effectiveCompanyId,
        fileName: existing.fileName,
        mimeType: existing.mimeType,
        action: "DOCUMENT_DOWNLOAD",
      });
      downloadUrl = `/api/files/${encodeURIComponent(existing.fileKey)}?token=${token}`;
    }

    const isSensitive = type.key === "PAN_CARD" || type.key === "AADHAAR_CARD";

    if (existing) {
      return {
        id: existing.id,
        documentTypeId: type.id,
        key: type.key,
        label: type.label,
        required: type.required,
        status: existing.status as any,
        fileKey: existing.fileKey,
        fileName: existing.fileName,
        fileSize: existing.fileSize,
        mimeType: existing.mimeType,
        version: existing.version,
        reviewedBy: existing.reviewedBy,
        reviewNote: existing.reviewNote,
        reviewedAt: existing.reviewedAt,
        updatedAt: existing.updatedAt,
        downloadUrl,
        isSensitiveId: isSensitive,
      };
    }

    return {
      id: null,
      documentTypeId: type.id,
      key: type.key,
      label: type.label,
      required: type.required,
      status: "NOT_UPLOADED",
      fileKey: null,
      fileName: null,
      fileSize: null,
      mimeType: null,
      version: 0,
      reviewedBy: null,
      reviewNote: null,
      reviewedAt: null,
      updatedAt: null,
      downloadUrl: undefined,
      isSensitiveId: isSensitive,
    };
  });

  const totalRequired = documents.filter((d) => d.required).length;
  const verifiedCount = documents.filter((d) => d.status === "VERIFIED").length;
  const uploadedCount = documents.filter((d) => d.status === "UPLOADED").length;
  const rejectedCount = documents.filter((d) => d.status === "REJECTED").length;
  const pendingCount = documents.filter((d) => d.status === "NOT_UPLOADED" && d.required).length;

  const allRequiredVerified = documents
    .filter((d) => d.required)
    .every((d) => d.status === "VERIFIED");

  return {
    documents,
    stats: {
      totalRequired,
      uploadedCount,
      verifiedCount,
      rejectedCount,
      pendingCount,
      allRequiredVerified,
    },
  };
}

export interface UploadDocumentInput {
  userId: string;
  documentTypeId: string;
  fileBuffer: Buffer;
  fileName: string;
  actorEmail: string;
  companyId: string;
  ipAddress?: string;
}

/**
 * Uploads a candidate document with magic bytes validation and version tracking.
 * - Rejects forged extensions (checks PDF, JPEG, PNG).
 * - Increments version number if re-uploaded.
 * - Records audit log.
 */
export async function uploadCandidateDocument(input: UploadDocumentInput) {
  assertTenantScope(input.companyId);

  // Magic bytes check - only allow genuine PDF, JPEG, and PNG documents
  const magicResult = validateMagicBytes(input.fileBuffer, ["pdf", "jpeg", "png"]);
  if (!magicResult.valid) {
    throw new Error(
      magicResult.error ||
        "Security validation failed: File content does not match genuine PDF or Image signatures."
    );
  }

  const documentType = await prisma.documentType.findUnique({
    where: { id: input.documentTypeId },
  });

  if (!documentType || documentType.companyId !== input.companyId) {
    throw new Error("Specified document type is invalid or does not belong to this tenant.");
  }

  // Look for existing candidate document to increment version
  const existing = await prisma.candidateDocument.findFirst({
    where: {
      userId: input.userId,
      documentTypeId: input.documentTypeId,
    },
  });

  const newVersion = existing ? existing.version + 1 : 1;

  // Save to private storage
  const storage = getStorageProvider();
  const saved = await storage.saveFile("documents", input.fileBuffer, input.fileName);

  let docRecord;
  if (existing) {
    // If there was an old file, optionally delete old file key from disk to save space
    if (existing.fileKey && existing.fileKey !== saved.fileKey) {
      await storage.deleteFile("documents", existing.fileKey).catch(() => {});
    }

    docRecord = await prisma.candidateDocument.update({
      where: { id: existing.id },
      data: {
        fileKey: saved.fileKey,
        fileName: saved.fileName,
        fileSize: saved.fileSize,
        mimeType: saved.mimeType,
        status: "UPLOADED",
        version: newVersion,
        reviewedBy: null,
        reviewNote: null,
        reviewedAt: null,
      },
      include: { documentType: true },
    });
  } else {
    docRecord = await prisma.candidateDocument.create({
      data: {
        userId: input.userId,
        documentTypeId: input.documentTypeId,
        fileKey: saved.fileKey,
        fileName: saved.fileName,
        fileSize: saved.fileSize,
        mimeType: saved.mimeType,
        status: "UPLOADED",
        version: 1,
      },
      include: { documentType: true },
    });
  }

  // Mandatory Audit Log
  await logAudit({
    companyId: input.companyId,
    userId: input.userId,
    actorEmail: input.actorEmail,
    action: "DOCUMENT_UPLOAD",
    entityType: "DOCUMENT",
    entityId: docRecord.id,
    details: {
      documentType: documentType.label,
      version: newVersion,
      fileName: saved.fileName,
      fileSize: saved.fileSize,
      mimeType: saved.mimeType,
    },
    ipAddress: input.ipAddress,
  });

  return docRecord;
}

/**
 * Manager approves a candidate document.
 */
export async function verifyDocument(
  documentId: string,
  actorEmail: string,
  actorId?: string,
  ipAddress?: string
) {
  const document = await prisma.candidateDocument.findUnique({
    where: { id: documentId },
    include: {
      documentType: true,
      user: { include: { company: true } },
    },
  });

  if (!document) {
    throw new Error("Document not found.");
  }

  const updated = await prisma.candidateDocument.update({
    where: { id: documentId },
    data: {
      status: "VERIFIED",
      reviewedBy: actorEmail,
      reviewedAt: new Date(),
      reviewNote: null,
    },
    include: { documentType: true },
  });

  // Audit log
  await logAudit({
    companyId: document.user.companyId,
    userId: document.userId,
    actorEmail,
    action: "DOCUMENT_VERIFIED",
    entityType: "DOCUMENT",
    entityId: document.id,
    details: {
      documentType: document.documentType.label,
      version: document.version,
      reviewedBy: actorEmail,
    },
    ipAddress,
  });

  // Create notification for candidate
  await prisma.notification.create({
    data: {
      userId: document.userId,
      title: "Document Verified",
      message: `Your ${document.documentType.label} (v${document.version}) has been verified and approved.`,
      type: "SUCCESS",
      link: document.user.company?.slug
        ? `/c/${document.user.company.slug}/documents`
        : `/documents`,
    },
  });

  return updated;
}

/**
 * Manager rejects a candidate document with a required reason.
 * Dispatches notification and rejection email prompting re-upload.
 */
export async function rejectDocument(
  documentId: string,
  reason: string,
  actorEmail: string,
  actorId?: string,
  ipAddress?: string
) {
  if (!reason || !reason.trim()) {
    throw new Error("Rejection reason is mandatory.");
  }

  const document = await prisma.candidateDocument.findUnique({
    where: { id: documentId },
    include: {
      documentType: true,
      user: { include: { company: true } },
    },
  });

  if (!document) {
    throw new Error("Document not found.");
  }

  const updated = await prisma.candidateDocument.update({
    where: { id: documentId },
    data: {
      status: "REJECTED",
      reviewedBy: actorEmail,
      reviewedAt: new Date(),
      reviewNote: reason.trim(),
    },
    include: { documentType: true },
  });

  // Audit log
  await logAudit({
    companyId: document.user.companyId,
    userId: document.userId,
    actorEmail,
    action: "DOCUMENT_REJECTED",
    entityType: "DOCUMENT",
    entityId: document.id,
    details: {
      documentType: document.documentType.label,
      version: document.version,
      reason: reason.trim(),
      reviewedBy: actorEmail,
    },
    ipAddress,
  });

  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const docUrl = document.user.company?.slug
    ? `${appUrl}/c/${document.user.company.slug}/documents`
    : `${appUrl}/documents`;

  // Create in-app notification
  await prisma.notification.create({
    data: {
      userId: document.userId,
      title: "Document Re-upload Required",
      message: `Your ${document.documentType.label} was rejected: "${reason.trim()}". Please upload a new copy.`,
      type: "ALERT",
      link: document.user.company?.slug
        ? `/c/${document.user.company.slug}/documents`
        : `/documents`,
    },
  });

  // Dispatch email notification to candidate
  await sendEmail({
    companyId: document.user.companyId,
    toEmail: document.user.email,
    subject: `Action Required: Document Re-upload - ${document.documentType.label}`,
    templateType: "DOCUMENT_REJECTED",
    variables: {
      name: document.user.name,
      document_name: document.documentType.label,
      rejection_reason: reason.trim(),
      reupload_url: docUrl,
    },
    customBody: `Hello ${document.user.name},\n\nYour uploaded document "${document.documentType.label}" requires correction.\n\nReason for Rejection:\n${reason.trim()}\n\nPlease review and upload a corrected document here: ${docUrl}\n\nThank you,\nOnboarding Verification Team`,
  });

  return updated;
}

/**
 * Candidate document erasure in full compliance with DPDP Act 2023 (Section 12: Right to Erasure).
 * Deletes the physical file from private storage and purges the record with audit logging.
 */
export async function eraseCandidateDocument(
  documentId: string,
  actorEmail: string,
  reason: string,
  ipAddress?: string
) {
  const document = await prisma.candidateDocument.findUnique({
    where: { id: documentId },
    include: {
      documentType: true,
      user: { include: { company: true } },
    },
  });

  if (!document) {
    throw new Error("Document not found.");
  }

  const storage = getStorageProvider();
  if (document.fileKey) {
    await storage.deleteFile("documents", document.fileKey).catch((err) => {
      console.warn(`Could not physically delete file ${document.fileKey}:`, err);
    });
  }

  // Delete record from database
  await prisma.candidateDocument.delete({
    where: { id: documentId },
  });

  // Mandatory DPDP compliance audit log
  await logAudit({
    companyId: document.user.companyId,
    userId: document.userId,
    actorEmail,
    action: "DOCUMENT_DELETED",
    entityType: "DOCUMENT",
    entityId: document.id,
    details: {
      documentTypeId: document.documentTypeId,
      documentType: document.documentType.label,
      fileName: document.fileName,
      version: document.version,
      reason: reason || "Candidate request under DPDP Act 2023 Section 12",
      complianceNotice: "DPDP_ACT_2023_RIGHT_TO_ERASURE_FULFILLED",
    },
    ipAddress,
  });

  return { success: true };
}

/**
 * Erases all documents uploaded by a candidate under DPDP Act 2023 compliance.
 */
export async function eraseAllCandidateDocuments(
  userId: string,
  actorEmail: string,
  reason: string,
  ipAddress?: string
) {
  const candidateDocs = await prisma.candidateDocument.findMany({
    where: { userId },
    include: { documentType: true, user: true },
  });

  const storage = getStorageProvider();

  for (const doc of candidateDocs) {
    if (doc.fileKey) {
      await storage.deleteFile("documents", doc.fileKey).catch(() => {});
    }
  }

  await prisma.candidateDocument.deleteMany({
    where: { userId },
  });

  const user = await prisma.user.findUnique({ where: { id: userId } });

  await logAudit({
    companyId: user?.companyId ?? null,
    userId,
    actorEmail,
    action: "DOCUMENT_DELETED",
    entityType: "DOCUMENT",
    entityId: userId,
    details: {
      deletedDocumentCount: candidateDocs.length,
      reason: reason || "Full candidate profile erasure under DPDP Act 2023 Section 12",
      complianceNotice: "DPDP_ACT_2023_RIGHT_TO_ERASURE_FULFILLED",
    },
    ipAddress,
  });

  return { success: true, count: candidateDocs.length };
}
