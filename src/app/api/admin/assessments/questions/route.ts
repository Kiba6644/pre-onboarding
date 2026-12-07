import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import {
  createAssessmentQuestion,
  deleteAssessmentQuestion,
} from "@/lib/dal/assessments";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const OptionSchema = z.object({
  id: z.string().optional(),
  text: z.string().min(1, "Option text cannot be empty"),
  isCorrect: z.boolean(),
});

const CreateQuestionSchema = z.object({
  assessmentId: z.string().min(1, "assessmentId is required"),
  companyId: z.string().optional(),
  type: z.enum(["MCQ", "MULTI", "WRITTEN", "AUDIO"]),
  prompt: z.string().min(1, "Question prompt is required"),
  maxPoints: z.number().min(0.1, "maxPoints must be at least 0.1").optional(),
  maxDurationSec: z.number().int().min(5).max(600).nullable().optional(),
  explanation: z.string().nullable().optional(),
  modelAnswer: z.string().nullable().optional(),
  options: z.array(OptionSchema).optional(),
  rubric: z.any().optional(),
});

const DeleteQuestionBodySchema = z.object({
  id: z.string().optional(),
  questionId: z.string().optional(),
});

/**
 * POST /api/admin/assessments/questions
 * Creates a new question in the assessment question bank.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const body = await req.json();

    const parsed = CreateQuestionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid input",
          details: parsed.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`),
        },
        { status: 400 }
      );
    }

    let scopedCompanyId: string | null = null;
    if (user.role === "ADMIN") {
      if (!user.companyId) {
        return NextResponse.json(
          { error: "No company associated with this admin account." },
          { status: 403 }
        );
      }
      if (parsed.data.companyId && parsed.data.companyId !== user.companyId) {
        return NextResponse.json(
          { error: "Forbidden: Cannot add questions to another company's assessment." },
          { status: 403 }
        );
      }
      scopedCompanyId = user.companyId;
    } else if (parsed.data.companyId) {
      scopedCompanyId = parsed.data.companyId;
    }

    const question = await createAssessmentQuestion(scopedCompanyId, parsed.data);

    await logAudit({
      companyId: scopedCompanyId,
      actorEmail: user.email,
      action: "SETTINGS_CHANGE",
      entityType: "ASSESSMENT",
      entityId: parsed.data.assessmentId,
      details: {
        action: "CREATE_QUESTION",
        questionId: question.id,
        questionType: question.type,
      },
    });

    return NextResponse.json({ question }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/admin/assessments/questions error:", error);
    const isForbidden =
      error.message?.includes("FORBIDDEN") ||
      error.message?.includes("UNAUTHORIZED") ||
      error.message?.includes("Insufficient permissions");
    const isNotFound = error.message?.includes("not found");
    return NextResponse.json(
      { error: error.message || "Failed to create question" },
      { status: isForbidden ? 403 : isNotFound ? 404 : 400 }
    );
  }
}

/**
 * DELETE /api/admin/assessments/questions
 * Deletes a question via query parameter (?id=...) or body ({ id: ... }).
 */
export async function DELETE(req: NextRequest) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);

    // Extract ID from query param or body
    let questionId = req.nextUrl.searchParams.get("id") || req.nextUrl.searchParams.get("questionId");

    if (!questionId) {
      try {
        const body = await req.json();
        const parsed = DeleteQuestionBodySchema.safeParse(body);
        if (parsed.success) {
          questionId = parsed.data.id || parsed.data.questionId || null;
        }
      } catch {
        // No json body
      }
    }

    if (!questionId) {
      return NextResponse.json(
        { error: "Question id is required in query parameter (?id=...) or request body." },
        { status: 400 }
      );
    }

    const scopedCompanyId = user.role === "SUPER_ADMIN" ? null : user.companyId;
    if (user.role === "ADMIN" && !scopedCompanyId) {
      return NextResponse.json(
        { error: "No company associated with this admin account." },
        { status: 403 }
      );
    }

    const result = await deleteAssessmentQuestion(questionId, scopedCompanyId);

    await logAudit({
      companyId: scopedCompanyId,
      actorEmail: user.email,
      action: "SETTINGS_CHANGE",
      entityType: "ASSESSMENT",
      details: {
        action: "DELETE_QUESTION",
        questionId,
      },
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("DELETE /api/admin/assessments/questions error:", error);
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
