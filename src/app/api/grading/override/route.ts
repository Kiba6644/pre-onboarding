import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { assertRole } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/audit";

const OverrideScoreSchema = z.object({
  answerId: z.string().min(1, "answerId is required"),
  newScore: z.number().min(0, "Score cannot be negative"),
  reason: z.string().min(3, "Reason for manual override must be provided (minimum 3 characters)"),
});

/**
 * POST /api/grading/override
 * Allows Managers, Admins, or Super Admins to manually override a candidate's answer score.
 * Updates the Answer record, recalculates the parent Attempt total score and pass/fail status,
 * and records an immutable audit log entry.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await assertRole(["MANAGER", "ADMIN", "SUPER_ADMIN"]);
    const body = await req.json();

    const parsed = OverrideScoreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid input",
          details: parsed.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`),
        },
        { status: 400 }
      );
    }

    const { answerId, newScore, reason } = parsed.data;

    // Fetch answer with attempt and assessment details
    const answer = await prisma.answer.findUnique({
      where: { id: answerId },
      include: {
        question: true,
        attempt: {
          include: {
            assessment: true,
            answers: true,
          },
        },
      },
    });

    if (!answer) {
      return NextResponse.json(
        { error: `Answer with ID "${answerId}" not found.` },
        { status: 404 }
      );
    }

    // Tenant boundary check
    if (user.role !== "SUPER_ADMIN" && answer.attempt.assessment.companyId !== user.companyId) {
      return NextResponse.json(
        { error: "Forbidden: Answer belongs to a different company organization." },
        { status: 403 }
      );
    }

    const maxAllowedScore = answer.question.maxPoints > 0 ? answer.question.maxPoints : answer.maxScore;
    if (newScore > maxAllowedScore) {
      return NextResponse.json(
        {
          error: `New score (${newScore}) cannot exceed the question maximum score (${maxAllowedScore}).`,
        },
        { status: 400 }
      );
    }

    const previousScore = answer.score;

    // Update Answer with new score, override author, and reason
    const updatedAnswer = await prisma.answer.update({
      where: { id: answerId },
      data: {
        score: newScore,
        overriddenBy: user.id,
        overrideReason: reason,
      },
    });

    // Recalculate Attempt score and status accurately across all attempt questions
    const [attemptQuestions, allAnswers] = await Promise.all([
      prisma.attemptQuestion.findMany({
        where: { attemptId: answer.attemptId },
      }),
      prisma.answer.findMany({
        where: { attemptId: answer.attemptId },
        include: { question: true },
      }),
    ]);

    const questionIds = attemptQuestions.map((aq) => aq.questionId);
    const questions =
      questionIds.length > 0
        ? await prisma.question.findMany({
            where: { id: { in: questionIds } },
          })
        : [];
    const questionMap = new Map(questions.map((q) => [q.id, q]));
    const answerMap = new Map(allAnswers.map((a) => [a.questionId, a]));

    let totalScore = 0;
    let totalMaxScore = 0;
    let hasUnscoredQuestion = false;
    let hasUnresolvedReview = false;

    if (attemptQuestions.length > 0) {
      for (const aq of attemptQuestions) {
        const q = questionMap.get(aq.questionId);
        const qMax = q && q.maxPoints > 0 ? q.maxPoints : 1.0;
        totalMaxScore += qMax;
        const ans = answerMap.get(aq.questionId);
        if (ans && ans.score !== null) {
          totalScore += ans.score;
          // Check if this answer has an unresolved AI grading error and hasn't been manually reviewed
          if (!ans.overriddenBy && ans.aiMeta) {
            try {
              const meta = JSON.parse(ans.aiMeta);
              if (meta.error) hasUnresolvedReview = true;
            } catch {}
          }
        } else {
          hasUnscoredQuestion = true;
        }
      }
    } else {
      for (const ans of allAnswers) {
        const qMax = ans.question.maxPoints > 0 ? ans.question.maxPoints : ans.maxScore || 1.0;
        totalMaxScore += qMax;
        if (ans.score !== null) {
          totalScore += ans.score;
          if (!ans.overriddenBy && ans.aiMeta) {
            try {
              const meta = JSON.parse(ans.aiMeta);
              if (meta.error) hasUnresolvedReview = true;
            } catch {}
          }
        } else {
          hasUnscoredQuestion = true;
        }
      }
    }

    const rawScorePct =
      totalMaxScore > 0 ? Math.round((totalScore / totalMaxScore) * 1000) / 10 : 0;
    const updatedScorePct = Math.min(100, Math.max(0, rawScorePct));

    const passMark = answer.attempt.assessment.passMark ?? 85.0;
    const isPassed = !hasUnscoredQuestion && !hasUnresolvedReview && updatedScorePct >= passMark;

    // Only transition from NEEDS_REVIEW to GRADED if all questions are scored and all errors are reviewed
    let newStatus = answer.attempt.status;
    if (newStatus === "NEEDS_REVIEW" && !hasUnscoredQuestion && !hasUnresolvedReview) {
      newStatus = "GRADED";
    }

    const updatedAttempt = await prisma.attempt.update({
      where: { id: answer.attemptId },
      data: {
        scorePct: updatedScorePct,
        passed: isPassed,
        status: newStatus,
      },
    });

    // Write audit log
    await logAudit({
      companyId: answer.attempt.assessment.companyId,
      userId: user.id,
      actorEmail: user.email,
      action: "SCORE_OVERRIDE",
      entityType: "ANSWER",
      entityId: answerId,
      details: {
        attemptId: answer.attemptId,
        questionId: answer.questionId,
        previousScore,
        newScore,
        maxScore: maxAllowedScore,
        reason,
        attemptScorePctBefore: answer.attempt.scorePct,
        attemptScorePctAfter: updatedScorePct,
        attemptPassedAfter: isPassed,
        overriddenByName: user.name,
      },
    });

    return NextResponse.json({
      success: true,
      answer: {
        id: updatedAnswer.id,
        score: updatedAnswer.score,
        maxScore: maxAllowedScore,
        overriddenBy: updatedAnswer.overriddenBy,
        overrideReason: updatedAnswer.overrideReason,
      },
      attempt: {
        id: updatedAttempt.id,
        status: updatedAttempt.status,
        scorePct: updatedAttempt.scorePct,
        passed: updatedAttempt.passed,
      },
    });
  } catch (error: any) {
    console.error("Score override error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process score override." },
      { status: 500 }
    );
  }
}
