import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { getCompanyBySlug } from "@/lib/dal/tenant";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password, companySlug } = body;

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    let companyId: string | undefined;
    if (companySlug) {
      const company = await getCompanyBySlug(companySlug);
      if (!company) {
        return NextResponse.json({ error: "Company not found." }, { status: 404 });
      }
      if (company.status !== "ACTIVE") {
        return NextResponse.json(
          { error: "This company organization account has been suspended. Please contact platform support." },
          { status: 403 }
        );
      }
      companyId = company.id;
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Find user by email (scoped to company if provided, or across tenants if platform login)
    let user: any = null;
    if (companyId) {
      user = await prisma.user.findFirst({
        where: { email: normalizedEmail, companyId },
        include: { company: true },
      });
    } else {
      const candidates = await prisma.user.findMany({
        where: { email: normalizedEmail },
        include: { company: true },
      });

      if (candidates.length === 1) {
        user = candidates[0];
      } else if (candidates.length > 1) {
        // Multi-tenant resolution: find candidate whose password matches
        for (const cand of candidates) {
          if (await verifyPassword(password, cand.passwordHash)) {
            user = cand;
            break;
          }
        }
        if (!user) {
          user = candidates[0]; // fallback to first candidate for failed login recording
        }
      }
    }

    if (!user) {
      await logAudit({
        actorEmail: email,
        action: "FAILED_LOGIN",
        entityType: "USER",
        details: { reason: "User does not exist" },
      });
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    // Check company status if user is scoped to a company
    if (user.company && user.company.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Your company organization account has been suspended. Please contact platform support." },
        { status: 403 }
      );
    }

    // Check account status
    if (user.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "This account has been deactivated. Please contact your administrator." },
        { status: 403 }
      );
    }

    // Check 15-minute lockout
    if (user.lockedUntil && new Date() < user.lockedUntil) {
      const remainingMinutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / (60 * 1000));
      return NextResponse.json(
        {
          error: `Account is temporarily locked due to repeated failed logins. Please try again in ${remainingMinutes} minute(s).`,
        },
        { status: 423 }
      );
    }

    // Verify password
    const isPasswordValid = await verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      const newFailedCount = user.failedLogins + 1;
      const isNowLocked = newFailedCount >= 5;
      const lockedUntil = isNowLocked ? new Date(Date.now() + 15 * 60 * 1000) : null;

      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLogins: newFailedCount,
          lockedUntil,
        },
      });

      await logAudit({
        companyId: user.companyId,
        userId: user.id,
        actorEmail: user.email,
        action: isNowLocked ? "LOCKED_OUT" : "FAILED_LOGIN",
        entityType: "USER",
        entityId: user.id,
        details: { failedLogins: newFailedCount, lockedUntil },
      });

      if (isNowLocked) {
        return NextResponse.json(
          { error: "Too many failed attempts. Account locked for 15 minutes." },
          { status: 423 }
        );
      }

      return NextResponse.json(
        { error: `Invalid email or password. Attempt ${newFailedCount} of 5 before temporary lockout.` },
        { status: 401 }
      );
    }

    // Password is valid - reset lock and failures
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLogins: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    const ip = req.headers.get("x-forwarded-for") || "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";
    await createSession(user.id, ip, userAgent);

    await logAudit({
      companyId: user.companyId,
      userId: user.id,
      actorEmail: user.email,
      action: "LOGIN",
      entityType: "USER",
      entityId: user.id,
      ipAddress: ip,
    });

    // Determine redirect
    let redirectUrl = "/";
    const slug = user.company?.slug;
    if (user.mustChangePassword) {
      redirectUrl = slug ? `/c/${slug}/change-password` : "/change-password";
    } else if (user.role === "USER") {
      redirectUrl = slug ? `/c/${slug}/dashboard` : "/dashboard";
    } else if (user.role === "SUPER_ADMIN") {
      redirectUrl = "/super-admin";
    } else {
      // MANAGER or ADMIN
      redirectUrl = slug ? `/c/${slug}/manager` : "/manager";
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        companySlug: slug,
      },
      redirectUrl,
    });
  } catch (error: any) {
    console.error("Login route error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
