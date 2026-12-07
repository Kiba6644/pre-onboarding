import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { updateLessonProgress } from "@/lib/dal/modules";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: lessonId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const positionSec = typeof body.positionSec === "number" ? body.positionSec : 0;
    const explicitStatus = typeof body.status === "string" ? body.status : undefined;

    const progress = await updateLessonProgress(
      user.id,
      lessonId,
      positionSec,
      explicitStatus
    );

    return NextResponse.json({ progress });
  } catch (error: any) {
    console.error("POST /api/lessons/[id]/progress error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update lesson progress" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return POST(req, context);
}
