import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getAttemptById } from "@/lib/dal/assessments";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: attemptId } = await context.params;
    const isManager = user.role === "MANAGER" || user.role === "ADMIN" || user.role === "SUPER_ADMIN";

    const attempt = await getAttemptById(attemptId, user.id, isManager);

    if (!attempt) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    return NextResponse.json({ attempt });
  } catch (error: any) {
    console.error("GET /api/attempts/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch attempt" },
      { status: 500 }
    );
  }
}
