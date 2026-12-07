import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { sendEmail } from "@/lib/email/service";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const { email, companySlug } = await req.json();

    if (!email) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    let companyId: string | undefined;
    let companyName = "Training Portal";
    if (companySlug) {
      const company = await getCompanyBySlug(companySlug);
      if (company) {
        companyId = company.id;
        companyName = company.name;
      }
    }

    const user = await prisma.user.findFirst({
      where: companyId
        ? { email: email.toLowerCase().trim(), companyId }
        : { email: email.toLowerCase().trim() },
    });

    // To prevent user enumeration attacks, return success even if user not found,
    // but only generate token and email if user actually exists.
    if (user && user.status === "ACTIVE") {
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          token,
          expiresAt,
        },
      });

      const appUrl = process.env.APP_URL || "http://localhost:3000";
      const resetUrl = companySlug
        ? `${appUrl}/c/${companySlug}/reset-password?token=${token}`
        : `${appUrl}/reset-password?token=${token}`;

      await sendEmail({
        companyId: user.companyId,
        toEmail: user.email,
        subject: `Reset Your Password - ${companyName}`,
        templateType: "PASSWORD_RESET",
        variables: {
          name: user.name,
          company_name: companyName,
          reset_url: resetUrl,
        },
        customBody: `Hello ${user.name},\n\nYou requested a password reset for ${companyName}.\nPlease click the link below to set a new password:\n\n${resetUrl}\n\nThis link is single-use and will expire in 30 minutes.\nIf you did not request this, please ignore this email.`,
      });

      await logAudit({
        companyId: user.companyId,
        userId: user.id,
        actorEmail: user.email,
        action: "PASSWORD_RESET_REQUESTED",
        entityType: "USER",
        entityId: user.id,
      });
    }

    return NextResponse.json({
      success: true,
      message: "If an active account exists with that email, a password reset link has been dispatched.",
    });
  } catch (error: any) {
    console.error("Forgot password error:", error);
    return NextResponse.json({ error: error.message || "Failed to process request" }, { status: 500 });
  }
}
