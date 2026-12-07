import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { resendCandidateCredentials } from "@/lib/dal/users";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["MANAGER", "ADMIN", "SUPER_ADMIN"]);
    const { id } = await params;

    const result = await resendCandidateCredentials(id, user.email);
    return NextResponse.json({
      success: true,
      message: "Temporary credentials regenerated and emailed to candidate.",
    });
  } catch (error: any) {
    console.error("Resend credentials error:", error);
    return NextResponse.json({ error: error.message || "Failed to resend credentials" }, { status: 400 });
  }
}
