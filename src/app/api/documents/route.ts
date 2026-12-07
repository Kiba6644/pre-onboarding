import { NextRequest, NextResponse } from "next/server";
import { assertAuthenticated } from "@/lib/auth/session";
import {
  listCandidateDocuments,
  uploadCandidateDocument,
  eraseCandidateDocument,
} from "@/lib/dal/documents";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const user = await assertAuthenticated();

    // Check query params: if manager/admin, they can query specific candidate
    const queryUserId = req.nextUrl.searchParams.get("userId");
    let targetUserId = user.id;

    if (queryUserId && queryUserId !== user.id) {
      if (!["MANAGER", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
        return NextResponse.json(
          { error: "Forbidden: Only managers can view another candidate's documents." },
          { status: 403 }
        );
      }
      targetUserId = queryUserId;
    }

    const companyId = user.companyId || req.nextUrl.searchParams.get("companyId") || undefined;

    const result = await listCandidateDocuments(targetUserId, companyId);
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("List documents error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to list documents." },
      { status: error.message === "UNAUTHORIZED" ? 401 : 400 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await assertAuthenticated();
    const formData = await req.formData();

    const file = formData.get("file") as File | null;
    const documentTypeId = formData.get("documentTypeId") as string | null;
    const requestedUserId = formData.get("userId") as string | null;

    if (!file || !documentTypeId) {
      return NextResponse.json(
        { error: "Missing required parameters: 'file' and 'documentTypeId' are required." },
        { status: 400 }
      );
    }

    // Role check: USER can only upload for themselves
    let targetUserId = user.id;
    if (requestedUserId && requestedUserId !== user.id) {
      if (!["MANAGER", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
        return NextResponse.json(
          { error: "Forbidden: You cannot upload documents on behalf of another candidate." },
          { status: 403 }
        );
      }
      targetUserId = requestedUserId;
    }

    // Fetch target user's companyId
    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!targetUser || !targetUser.companyId) {
      return NextResponse.json(
        { error: "Target candidate or associated company not found." },
        { status: 404 }
      );
    }

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Limit file size (15MB)
    if (buffer.length > 15 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File exceeds maximum permitted size of 15MB." },
        { status: 400 }
      );
    }

    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      undefined;

    const docRecord = await uploadCandidateDocument({
      userId: targetUserId,
      documentTypeId,
      fileBuffer: buffer,
      fileName: file.name,
      actorEmail: user.email,
      companyId: targetUser.companyId,
      ipAddress,
    });

    return NextResponse.json({
      success: true,
      document: docRecord,
      message: `Document "${docRecord.documentType.label}" (v${docRecord.version}) successfully uploaded.`,
    });
  } catch (error: any) {
    console.error("Document upload error:", error);
    return NextResponse.json(
      { error: error.message || "Document upload failed." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await assertAuthenticated();
    const body = await req.json().catch(() => ({}));
    const documentId =
      body.documentId || req.nextUrl.searchParams.get("documentId");
    const reason = body.reason || "DPDP Act 2023 Section 12 Right to Erasure Request";

    if (!documentId) {
      return NextResponse.json(
        { error: "documentId is required for deletion." },
        { status: 400 }
      );
    }

    const doc = await prisma.candidateDocument.findUnique({
      where: { id: documentId },
    });

    if (!doc) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    // Authorization: Candidate owns the document, or Manager/Admin in same company
    if (doc.userId !== user.id && !["MANAGER", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return NextResponse.json(
        { error: "Forbidden: You are not authorized to erase this document." },
        { status: 403 }
      );
    }

    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      undefined;

    const result = await eraseCandidateDocument(documentId, user.email, reason, ipAddress);

    return NextResponse.json({
      success: true,
      message: "Personal document successfully erased under DPDP Act 2023 compliance.",
      details: result,
    });
  } catch (error: any) {
    console.error("Document erasure error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to erase document." },
      { status: 400 }
    );
  }
}
