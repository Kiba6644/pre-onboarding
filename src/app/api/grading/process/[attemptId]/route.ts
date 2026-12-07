import { NextRequest, NextResponse } from "next/server";
import { assertAuthenticated } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { gradeAttemptDirectly, enqueueGradingJob } from "@/lib/services/gradingQueue";
import { logAudit } from "@/lib/audit";

/**
 * POST /api/grading/process/[attemptId]
 * Triggers or retries AI grading for an assessment attempt.
 * Available to the candidate owner of the attempt or Managers/Admins.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  try {
    const user = await assertAuthenticated();
    const { attemptId } = await params;

    const attempt = await prisma.attempt.findUnique({
      where: { id: attemptId },
      include: {
        assessment: true,
      },
    });

    if (!attempt) {
      return NextResponse.json(
        { error: `Attempt "${attemptId}" not found.` },
        { status: 404 }
      );
    }

    // Tenant check: User must belong to the same company unless SUPER_ADMIN
    if (user.role !== "SUPER_ADMIN" && attempt.assessment.companyId !== user.companyId) {
      return NextResponse.json(
        { error: "Forbidden: Attempt belongs to a different organization." },
        { status: 403 }
      );
    }

    // Permission check: Candidate can only grade their own attempt; Managers/Admins can grade any attempt
    const isOwner = attempt.userId === user.id;
    const isPrivileged = ["MANAGER", "ADMIN", "SUPER_ADMIN"].includes(user.role);

    if (!isOwner && !isPrivileged) {
      return NextResponse.json(
        { error: "Forbidden: You are not authorized to grade this attempt." },
        { status: 403 }
      );
    }

    // Optional query parameter: ?async=true
    const url = new URL(req.url);
    const runAsync = url.searchParams.get("async") === "true";

    if (runAsync) {
      const jobId = await enqueueGradingJob(attemptId, attempt.assessment.companyId);
      return NextResponse.json({
        success: true,
        queued: true,
        jobId,
        message: "Grading job enqueued for background processing.",
      });
    }

    // Direct synchronous grading
    const summary = await gradeAttemptDirectly(attemptId);

    // Audit log
    await logAudit({
      companyId: attempt.assessment.companyId,
      userId: user.id,
      actorEmail: user.email,
      action: "ASSESSMENT_SUBMIT",
      entityType: "ATTEMPT",
      entityId: attemptId,
      details: {
        status: summary.status,
        scorePct: summary.scorePct,
        passed: summary.passed,
        initiatedByRole: user.role,
      },
    });

    return NextResponse.json({
      success: true,
      summary,
    });
  } catch (error: any) {
    console.error("Grading process error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process grading." },
      { status: 500 }
    );
  }
}

/**
 * GET /api/grading/process/[attemptId]
 * Returns current grading status and score details for an attempt.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  try {
    const user = await assertAuthenticated();
    const { attemptId } = await params;

    const attempt = await prisma.attempt.findUnique({
      where: { id: attemptId },
      include: {
        assessment: {
          select: {
            id: true,
            title: true,
            passMark: true,
            companyId: true,
          },
        },
        answers: {
          include: {
            question: {
              select: {
                id: true,
                type: true,
                prompt: true,
                maxPoints: true,
              },
            },
          },
        },
      },
    });

    if (!attempt) {
      return NextResponse.json(
        { error: `Attempt "${attemptId}" not found.` },
        { status: 404 }
      );
    }

    // Permission check
    const isOwner = attempt.userId === user.id;
    const isPrivileged = ["MANAGER", "ADMIN", "SUPER_ADMIN"].includes(user.role);

    if (!isOwner && !isPrivileged) {
      return NextResponse.json(
        { error: "Forbidden: You are not authorized to view this attempt." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      attempt: {
        id: attempt.id,
        status: attempt.status,
        scorePct: attempt.scorePct,
        passed: attempt.passed,
        submittedAt: attempt.submittedAt,
        durationSec: attempt.durationSec,
        assessment: attempt.assessment,
        answers: attempt.answers.map((a) => ({
          id: a.id,
          questionId: a.questionId,
          type: a.question.type,
          prompt: a.question.prompt,
          score: a.score,
          maxScore: a.maxScore,
          transcript: a.transcript,
          aiResult: a.aiResult ? JSON.parse(a.aiResult) : null,
          aiMeta: a.aiMeta ? JSON.parse(a.aiMeta) : null,
          overriddenBy: a.overriddenBy,
          overrideReason: a.overrideReason,
        })),
      },
    });
  } catch (error: any) {
    console.error("Grading status error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to retrieve grading status." },
      { status: 500 }
    );
  }
}
