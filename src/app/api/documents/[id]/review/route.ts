import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { verifyDocument, rejectDocument } from "@/lib/dal/documents";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["MANAGER", "ADMIN", "SUPER_ADMIN"]);
    const { id: documentId } = await params;

    if (!documentId) {
      return NextResponse.json({ error: "Document ID is required." }, { status: 400 });
    }

    const body = await req.json();
    const { action, reason } = body;

    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      undefined;

    if (action === "VERIFY") {
      const updated = await verifyDocument(documentId, user.email, user.id, ipAddress);
      return NextResponse.json({
        success: true,
        action: "VERIFIED",
        document: updated,
        message: `Document "${updated.documentType.label}" verified successfully.`,
      });
    }

    if (action === "REJECT") {
      if (!reason || !reason.trim()) {
        return NextResponse.json(
          { error: "A clear rejection reason must be provided so the candidate can rectify the submission." },
          { status: 400 }
        );
      }

      const updated = await rejectDocument(
        documentId,
        reason.trim(),
        user.email,
        user.id,
        ipAddress
      );

      return NextResponse.json({
        success: true,
        action: "REJECTED",
        document: updated,
        message: `Document rejected. Re-upload request dispatched to candidate.`,
      });
    }

    return NextResponse.json(
      { error: "Invalid action. Expected 'VERIFY' or 'REJECT'." },
      { status: 400 }
    );
  } catch (error: any) {
    console.error("Document review error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process document review." },
      { status: 400 }
    );
  }
}
