import { prisma } from "@/lib/db";
import {
  getStorageProvider,
  validateMagicBytes,
  generateSignedDownloadToken,
} from "@/lib/storage/service";
import { logAudit } from "@/lib/audit";
import { assertTenantScope } from "@/lib/dal/tenant";

export interface UploadOfferInput {
  userId: string;
  fileBuffer: Buffer;
  fileName: string;
  actorEmail: string;
  actorId?: string;
  companyId: string;
  ipAddress?: string;
}

export interface FormattedOfferLetter {
  id: string;
  userId: string;
  fileKey: string;
  fileName: string;
  fileSize: number;
  version: number;
  uploadedBy: string;
  uploadedAt: Date;
  acknowledgedAt: Date | null;
  downloadUrl: string;
}

/**
 * Manager uploads an official offer letter PDF for a candidate with automatic version tracking.
 * - Validates PDF binary magic bytes signature (%PDF-).
 * - Determines next version number (v1, v2, ...).
 * - Saves into private 'offers' storage bucket.
 * - Dispatches candidate notification and records audit log.
 */
export async function uploadOfferLetter(input: UploadOfferInput): Promise<FormattedOfferLetter> {
  assertTenantScope(input.companyId);

  // Magic bytes check - Offer letters must strictly be authentic PDF files
  const magicResult = validateMagicBytes(input.fileBuffer, ["pdf"]);
  if (!magicResult.valid) {
    throw new Error(
      magicResult.error ||
        "Security validation failed: Offer letters must be authentic PDF documents starting with %PDF- signature."
    );
  }

  const candidate = await prisma.user.findUnique({
    where: { id: input.userId },
    include: { company: true },
  });

  if (!candidate || candidate.companyId !== input.companyId) {
    throw new Error("Target candidate not found in this company tenant.");
  }

  // Get previous latest version
  const latestOffer = await prisma.offerLetter.findFirst({
    where: { userId: input.userId },
    orderBy: { version: "desc" },
  });

  const nextVersion = latestOffer ? latestOffer.version + 1 : 1;

  // Save to private storage
  const storage = getStorageProvider();
  const saved = await storage.saveFile("offers", input.fileBuffer, input.fileName);

  const offerRecord = await prisma.offerLetter.create({
    data: {
      userId: input.userId,
      fileKey: saved.fileKey,
      fileName: saved.fileName,
      fileSize: saved.fileSize,
      version: nextVersion,
      uploadedBy: input.actorEmail,
      uploadedAt: new Date(),
    },
  });

  // Audit log
  await logAudit({
    companyId: input.companyId,
    userId: input.userId,
    actorEmail: input.actorEmail,
    action: "OFFER_LETTER_UPLOAD",
    entityType: "OFFER_LETTER",
    entityId: offerRecord.id,
    details: {
      version: nextVersion,
      fileName: saved.fileName,
      fileSize: saved.fileSize,
      candidateEmail: candidate.email,
    },
    ipAddress: input.ipAddress,
  });

  // Dispatch candidate notification
  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const offerUrl = candidate.company?.slug
    ? `${appUrl}/c/${candidate.company.slug}/offer`
    : `${appUrl}/offer`;

  await prisma.notification.create({
    data: {
      userId: candidate.id,
      title: `Offer Letter Issued (v${nextVersion})`,
      message: `Your employment offer letter (Version ${nextVersion}) is now available for review and acknowledgment.`,
      type: "SUCCESS",
      link: candidate.company?.slug ? `/c/${candidate.company.slug}/offer` : `/offer`,
    },
  });

  const token = generateSignedDownloadToken({
    fileKey: offerRecord.fileKey,
    bucket: "offers",
    userId: candidate.id,
    companyId: input.companyId,
    fileName: offerRecord.fileName,
    mimeType: "application/pdf",
    action: "OFFER_LETTER_DOWNLOAD",
  });

  return {
    id: offerRecord.id,
    userId: offerRecord.userId,
    fileKey: offerRecord.fileKey,
    fileName: offerRecord.fileName,
    fileSize: offerRecord.fileSize,
    version: offerRecord.version,
    uploadedBy: offerRecord.uploadedBy,
    uploadedAt: offerRecord.uploadedAt,
    acknowledgedAt: offerRecord.acknowledgedAt,
    downloadUrl: `/api/files/${encodeURIComponent(offerRecord.fileKey)}?token=${token}`,
  };
}

/**
 * Retrieves the latest offer letter for a candidate with a short-lived download token.
 */
export async function getLatestOfferLetter(
  userId: string,
  companyId?: string
): Promise<FormattedOfferLetter | null> {
  const offer = await prisma.offerLetter.findFirst({
    where: { userId },
    orderBy: { version: "desc" },
    include: { user: true },
  });

  if (!offer) return null;

  const effectiveCompanyId = companyId || offer.user.companyId || undefined;

  const token = generateSignedDownloadToken({
    fileKey: offer.fileKey,
    bucket: "offers",
    userId: offer.userId,
    companyId: effectiveCompanyId,
    fileName: offer.fileName,
    mimeType: "application/pdf",
    action: "OFFER_LETTER_DOWNLOAD",
  });

  return {
    id: offer.id,
    userId: offer.userId,
    fileKey: offer.fileKey,
    fileName: offer.fileName,
    fileSize: offer.fileSize,
    version: offer.version,
    uploadedBy: offer.uploadedBy,
    uploadedAt: offer.uploadedAt,
    acknowledgedAt: offer.acknowledgedAt,
    downloadUrl: `/api/files/${encodeURIComponent(offer.fileKey)}?token=${token}`,
  };
}

/**
 * Candidate acknowledges receipt of their offer letter.
 */
export async function acknowledgeOfferLetter(
  offerId: string,
  candidateUserId: string,
  actorEmail: string,
  ipAddress?: string
): Promise<FormattedOfferLetter> {
  const offer = await prisma.offerLetter.findUnique({
    where: { id: offerId },
    include: { user: { include: { company: true } } },
  });

  if (!offer) {
    throw new Error("Offer letter record not found.");
  }

  if (offer.userId !== candidateUserId) {
    throw new Error("Forbidden: You cannot acknowledge an offer letter belonging to another candidate.");
  }

  const updated = await prisma.offerLetter.update({
    where: { id: offerId },
    data: {
      acknowledgedAt: new Date(),
    },
  });

  // Audit log
  await logAudit({
    companyId: offer.user.companyId,
    userId: offer.userId,
    actorEmail,
    action: "OFFER_LETTER_ACKNOWLEDGE",
    entityType: "OFFER_LETTER",
    entityId: offer.id,
    details: {
      version: offer.version,
      fileName: offer.fileName,
      acknowledgedAt: updated.acknowledgedAt,
    },
    ipAddress,
  });

  // Notification for candidate acknowledgment confirmation
  await prisma.notification.create({
    data: {
      userId: candidateUserId,
      title: "Offer Receipt Confirmed",
      message: `You have successfully acknowledged receipt of Offer Letter (v${offer.version}).`,
      type: "SUCCESS",
    },
  });

  const token = generateSignedDownloadToken({
    fileKey: updated.fileKey,
    bucket: "offers",
    userId: updated.userId,
    companyId: offer.user.companyId || undefined,
    fileName: updated.fileName,
    mimeType: "application/pdf",
    action: "OFFER_LETTER_DOWNLOAD",
  });

  return {
    id: updated.id,
    userId: updated.userId,
    fileKey: updated.fileKey,
    fileName: updated.fileName,
    fileSize: updated.fileSize,
    version: updated.version,
    uploadedBy: updated.uploadedBy,
    uploadedAt: updated.uploadedAt,
    acknowledgedAt: updated.acknowledgedAt,
    downloadUrl: `/api/files/${encodeURIComponent(updated.fileKey)}?token=${token}`,
  };
}
