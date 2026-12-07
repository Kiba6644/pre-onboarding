import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { deleteAssessmentQuestion } from "@/lib/dal/assessments";
import { logAudit } from "@/lib/audit";

/**
 * DELETE /api/admin/assessments/questions/[id]
 * Deletes a question from the assessment question bank.
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const { id } = await params;

    if (!id) {
      return NextResponse.json({ error: "Question ID is required" }, { status: 400 });
    }

    const scopedCompanyId = user.role === "SUPER_ADMIN" ? null : user.companyId;
    if (user.role === "ADMIN" && !scopedCompanyId) {
      return NextResponse.json(
        { error: "No company associated with this admin account." },
        { status: 403 }
      );
    }

    const result = await deleteAssessmentQuestion(id, scopedCompanyId);

    await logAudit({
      companyId: scopedCompanyId,
      actorEmail: user.email,
      action: "SETTINGS_CHANGE",
      entityType: "ASSESSMENT",
      details: {
        action: "DELETE_QUESTION",
        questionId: id,
      },
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("DELETE /api/admin/assessments/questions/[id] error:", error);
    const isForbidden =
      error.message?.includes("FORBIDDEN") ||
      error.message?.includes("UNAUTHORIZED") ||
      error.message?.includes("Insufficient permissions");
    const isNotFound = error.message?.includes("not found");
    return NextResponse.json(
      { error: error.message || "Failed to delete question" },
      { status: isForbidden ? 403 : isNotFound ? 404 : 400 }
    );
  }
}
