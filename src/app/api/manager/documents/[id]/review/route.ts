import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { reviewDocument } from "@/lib/dal/analytics";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["MANAGER", "ADMIN", "SUPER_ADMIN"]);
    const { id } = await params;
    const body = await req.json();

    const { decision, reviewNote } = body;

    if (decision !== "VERIFY" && decision !== "REJECT") {
      return NextResponse.json(
        { error: "Invalid decision. Must be 'VERIFY' or 'REJECT'." },
        { status: 400 }
      );
    }

    if (decision === "REJECT" && (!reviewNote || reviewNote.trim().length < 5)) {
      return NextResponse.json(
        { error: "A clear rejection reason (minimum 5 characters) is mandatory." },
        { status: 400 }
      );
    }

    const updated = await reviewDocument({
      documentId: id,
      reviewerId: user.id,
      reviewerEmail: user.email,
      decision,
      reviewNote,
    });

    return NextResponse.json({
      success: true,
      document: updated,
      message: decision === "VERIFY" ? "Document approved and verified." : "Document rejected.",
    });
  } catch (error: any) {
    console.error("Document review error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process document review" },
      { status: 500 }
    );
  }
}
