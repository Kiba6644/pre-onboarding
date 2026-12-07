import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  hashPassword,
  verifyPassword,
  validatePasswordPolicy,
} from "@/lib/auth/password";
import {
  getSessionUser,
  invalidateAllUserSessions,
  createSession,
} from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }

    const body = await req.json();
    const { currentPassword, newPassword, confirmPassword } = body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { error: "Current password, new password, and confirmation are required." },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: "New password and confirmation do not match." },
        { status: 400 }
      );
    }

    // Fetch user with current passwordHash
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    // Verify current password
    const isCurrentValid = await verifyPassword(currentPassword, dbUser.passwordHash);
    if (!isCurrentValid) {
      return NextResponse.json(
        { error: "The current password you entered is incorrect." },
        { status: 400 }
      );
    }

    // Enforce password policy
    const policyResult = validatePasswordPolicy(newPassword, dbUser.email, currentPassword);
    if (!policyResult.valid) {
      return NextResponse.json(
        { error: policyResult.errors.join(" ") },
        { status: 400 }
      );
    }

    // Hash new password
    const newHash = await hashPassword(newPassword);

    // Update user
    await prisma.user.update({
      where: { id: dbUser.id },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
      },
    });

    // Invalidate all existing sessions (logout everywhere per Section 4.1)
    await invalidateAllUserSessions(dbUser.id);

    // Create fresh session for this device
    const ip = req.headers.get("x-forwarded-for") || "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";
    await createSession(dbUser.id, ip, userAgent);

    await logAudit({
      companyId: dbUser.companyId,
      userId: dbUser.id,
      actorEmail: dbUser.email,
      action: "PASSWORD_CHANGE",
      entityType: "USER",
      entityId: dbUser.id,
      ipAddress: ip,
    });

    // Determine redirect
    const slug = user.company?.slug;
    let redirectUrl = "/";
    if (dbUser.role === "USER") {
      redirectUrl = slug ? `/c/${slug}/dashboard` : "/dashboard";
    } else if (dbUser.role === "SUPER_ADMIN") {
      redirectUrl = "/super-admin";
    } else {
      redirectUrl = slug ? `/c/${slug}/manager` : "/manager";
    }

    return NextResponse.json({
      success: true,
      message: "Password changed successfully.",
      redirectUrl,
    });
  } catch (error: any) {
    console.error("Change password route error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
