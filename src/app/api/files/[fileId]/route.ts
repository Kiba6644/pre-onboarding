import { NextRequest, NextResponse } from "next/server";
import { Readable } from "stream";
import {
  getStorageProvider,
  verifySignedDownloadToken,
} from "@/lib/storage/service";
import { logAudit } from "@/lib/audit";
import { getSessionUser } from "@/lib/auth/session";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ fileId: string }> }
) {
  try {
    const { fileId } = await params;
    const token = req.nextUrl.searchParams.get("token");

    if (!token) {
      return NextResponse.json(
        { error: "Access denied: Missing short-lived download token." },
        { status: 401 }
      );
    }

    // Cryptographic verification of token signature and 30-minute validity
    let payload;
    try {
      payload = verifySignedDownloadToken(token);
    } catch (err: any) {
      return NextResponse.json(
        { error: `Security check failed: ${err.message}` },
        { status: 403 }
      );
    }

    const decodedFileId = decodeURIComponent(fileId);
    if (payload.fileKey !== decodedFileId && payload.fileKey !== fileId) {
      return NextResponse.json(
        { error: "Token mismatch: Download token was not issued for this file." },
        { status: 403 }
      );
    }

    const storage = getStorageProvider();
    const fileData = await storage.getFileStream(payload.bucket, payload.fileKey);

    // Optional user session context
    const sessionUser = await getSessionUser();
    const actorEmail =
      sessionUser?.email ||
      (payload.userId ? `candidate:${payload.userId}` : "SIGNED_TOKEN_BEARER");

    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      undefined;

    // Mandatory DPDP Audit Logging for every document or offer download
    await logAudit({
      companyId: payload.companyId || sessionUser?.companyId || null,
      userId: payload.userId || sessionUser?.id || null,
      actorEmail,
      action: payload.action, // "DOCUMENT_DOWNLOAD" or "OFFER_LETTER_DOWNLOAD"
      entityType: payload.action === "DOCUMENT_DOWNLOAD" ? "DOCUMENT" : "OFFER_LETTER",
      entityId: payload.fileKey,
      details: {
        fileName: fileData.fileName,
        size: fileData.size,
        mimeType: fileData.mimeType,
        bucket: payload.bucket,
        downloadedAt: new Date().toISOString(),
      },
      ipAddress,
    });

    const headers = new Headers();
    headers.set("Content-Type", fileData.mimeType);
    headers.set("Content-Length", fileData.size.toString());
    // Safe download filename
    headers.set(
      "Content-Disposition",
      `inline; filename="${encodeURIComponent(fileData.fileName)}"`
    );
    headers.set("Cache-Control", "private, no-cache, no-store, must-revalidate");
    headers.set("Pragma", "no-cache");
    headers.set("Expires", "0");

    const webStream = Readable.toWeb(fileData.stream as any);
    return new NextResponse(webStream as any, {
      status: 200,
      headers,
    });
  } catch (error: any) {
    console.error("File streaming error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to stream file." },
      { status: 500 }
    );
  }
}
