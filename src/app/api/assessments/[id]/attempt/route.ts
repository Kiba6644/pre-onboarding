import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { startAttempt } from "@/lib/dal/assessments";
import { logAudit } from "@/lib/audit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: assessmentId } = await context.params;

    const attempt = await startAttempt(user.id, assessmentId);

    // Audit log attempt start
    await logAudit({
      companyId: user.companyId,
      userId: user.id,
      actorEmail: user.email,
      action: "ASSESSMENT_START",
      entityType: "ATTEMPT",
      entityId: attempt?.id,
      details: {
        assessmentId,
        attemptNumber: attempt?.number,
      },
    });

    return NextResponse.json({ attempt }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/assessments/[id]/attempt error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to start assessment attempt" },
      { status: 400 }
    );
  }
}
