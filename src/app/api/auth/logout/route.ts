import { NextRequest, NextResponse } from "next/server";
import { destroyCurrentSession, getSessionUser } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (user) {
      await logAudit({
        companyId: user.companyId,
        userId: user.id,
        actorEmail: user.email,
        action: "LOGOUT",
        entityType: "USER",
        entityId: user.id,
      });
    }

    await destroyCurrentSession();

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Logout error:", error);
    return NextResponse.json({ error: error.message || "Logout failed" }, { status: 500 });
  }
}
