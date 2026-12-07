import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { submitAttempt } from "@/lib/dal/assessments";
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

    const { id: attemptId } = await context.params;

    const result = await submitAttempt(attemptId);

    // Audit log attempt submission
    await logAudit({
      companyId: user.companyId,
      userId: user.id,
      actorEmail: user.email,
      action: "ASSESSMENT_SUBMIT",
      entityType: "ATTEMPT",
      entityId: attemptId,
      details: {
        scorePct: result?.scorePct,
        passed: result?.passed,
        durationSec: result?.durationSec,
      },
    });

    return NextResponse.json({ result });
  } catch (error: any) {
    console.error("POST /api/attempts/[id]/submit error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to submit assessment" },
      { status: 500 }
    );
  }
}
