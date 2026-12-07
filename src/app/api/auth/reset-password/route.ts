import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, validatePasswordPolicy } from "@/lib/auth/password";
import { invalidateAllUserSessions } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const { token, newPassword, confirmPassword } = await req.json();

    if (!token || !newPassword || !confirmPassword) {
      return NextResponse.json({ error: "Token and password fields are required." }, { status: 400 });
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
    }

    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { token },
    });

    if (!resetRecord || resetRecord.used || new Date() > resetRecord.expiresAt) {
      return NextResponse.json(
        { error: "This password reset link is invalid, expired, or has already been used." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: resetRecord.userId },
      include: { company: true },
    });

    if (!user || user.status !== "ACTIVE") {
      return NextResponse.json({ error: "User account is unavailable." }, { status: 400 });
    }

    const policy = validatePasswordPolicy(newPassword, user.email);
    if (!policy.valid) {
      return NextResponse.json({ error: policy.errors.join(" ") }, { status: 400 });
    }

    const newHash = await hashPassword(newPassword);

    // Update password and mark token used in a transaction
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: newHash,
          mustChangePassword: false,
          failedLogins: 0,
          lockedUntil: null,
        },
      }),
      prisma.passwordResetToken.update({
        where: { id: resetRecord.id },
        data: { used: true },
      }),
    ]);

    // Invalidate old sessions
    await invalidateAllUserSessions(user.id);

    await logAudit({
      companyId: user.companyId,
      userId: user.id,
      actorEmail: user.email,
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "USER",
      entityId: user.id,
    });

    const loginUrl = user.company?.slug ? `/c/${user.company.slug}/login` : "/login";

    return NextResponse.json({
      success: true,
      message: "Password reset successfully. You may now log in with your new password.",
      loginUrl,
    });
  } catch (error: any) {
    console.error("Reset password error:", error);
    return NextResponse.json({ error: error.message || "Failed to reset password" }, { status: 500 });
  }
}
