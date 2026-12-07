import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { resetCandidateAttempts } from "@/lib/dal/users";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["MANAGER", "ADMIN", "SUPER_ADMIN"]);
    const { id } = await params;
    const { reason } = await req.json();

    if (!reason || reason.trim().length < 5) {
      return NextResponse.json(
        { error: "A clear justification reason (min 5 characters) is required for audit trail." },
        { status: 400 }
      );
    }

    const result = await resetCandidateAttempts(id, user.email, user.id, reason.trim());
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Reset attempts error:", error);
    return NextResponse.json({ error: error.message || "Failed to reset attempts" }, { status: 400 });
  }
}
