import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { saveAnswer } from "@/lib/dal/assessments";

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
    const body = await req.json();

    const { questionId, response, audioFileKey } = body;

    if (!questionId) {
      return NextResponse.json({ error: "Question ID is required" }, { status: 400 });
    }

    const saved = await saveAnswer(attemptId, questionId, response, audioFileKey);

    return NextResponse.json({
      success: true,
      answer: {
        id: saved.id,
        questionId: saved.questionId,
        score: saved.score,
        savedAt: saved.updatedAt,
      },
    });
  } catch (error: any) {
    console.error("POST /api/attempts/[id]/save error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to autosave answer" },
      { status: 400 }
    );
  }
}
