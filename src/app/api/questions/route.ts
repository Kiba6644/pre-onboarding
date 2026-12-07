import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const body = await req.json();

    const {
      assessmentId,
      type = "MCQ",
      prompt,
      options,
      correctAnswer,
      rubric,
      modelAnswer,
      maxPoints = 1.0,
      maxDurationSec,
      explanation,
    } = body;

    if (!assessmentId || !prompt) {
      return NextResponse.json(
        { error: "Assessment ID and question prompt are required." },
        { status: 400 }
      );
    }

    const assessment = await prisma.assessment.findUnique({
      where: { id: assessmentId },
    });

    if (!assessment) {
      return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
    }

    if (user.role === "ADMIN" && assessment.companyId !== user.companyId) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    const question = await prisma.question.create({
      data: {
        assessmentId,
        type,
        prompt,
        options: options ? (typeof options === "object" ? JSON.stringify(options) : options) : null,
        correctAnswer: correctAnswer
          ? typeof correctAnswer === "object"
            ? JSON.stringify(correctAnswer)
            : correctAnswer
          : null,
        rubric: rubric ? (typeof rubric === "object" ? JSON.stringify(rubric) : rubric) : null,
        modelAnswer: modelAnswer || null,
        maxPoints: Number(maxPoints) || 1.0,
        maxDurationSec: maxDurationSec ? Number(maxDurationSec) : null,
        explanation: explanation || null,
      },
    });

    return NextResponse.json({ question }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/questions error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create question." },
      { status: 500 }
    );
  }
}
