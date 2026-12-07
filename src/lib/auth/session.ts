import { cookies } from "next/headers";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { parseCompany, ParsedCompany } from "@/lib/dal/tenant";
import { User } from "@prisma/client";

export const SESSION_COOKIE_NAME = "session_token";
export const SESSION_DURATION_DAYS = 7;

export type UserRole = "USER" | "MANAGER" | "ADMIN" | "SUPER_ADMIN";

export interface AuthenticatedUser extends Omit<User, "passwordHash"> {
  company: ParsedCompany | null;
}

export async function createSession(
  userId: string,
  ipAddress?: string,
  userAgent?: string
): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      userId,
      token,
      ipAddress: ipAddress ?? null,
      userAgent: userAgent ?? null,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return token;
}

export async function getSessionUser(): Promise<AuthenticatedUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const session = await prisma.session.findUnique({
      where: { token },
      include: {
        user: {
          include: {
            company: true,
          },
        },
      },
    });

    if (!session) return null;

    // Check expiration
    if (new Date() > session.expiresAt) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      return null;
    }

    // Check user status
    if (session.user.status !== "ACTIVE") {
      return null;
    }

    // Check company status (if user belongs to a tenant company)
    if (session.user.company && session.user.company.status !== "ACTIVE") {
      return null;
    }

    const { passwordHash, ...userWithoutPassword } = session.user;

    return {
      ...userWithoutPassword,
      company: session.user.company ? parseCompany(session.user.company) : null,
    };
  } catch (error) {
    console.error("getSessionUser error:", error);
    return null;
  }
}

export async function destroyCurrentSession(): Promise<void> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      await prisma.session.delete({ where: { token } }).catch(() => {});
    }
    cookieStore.delete({
      name: SESSION_COOKIE_NAME,
      path: "/",
    });
  } catch (error) {
    console.error("destroyCurrentSession error:", error);
  }
}

export async function invalidateAllUserSessions(userId: string): Promise<void> {
  try {
    await prisma.session.deleteMany({
      where: { userId },
    });
  } catch (error) {
    console.error("invalidateAllUserSessions error:", error);
  }
}

export async function assertAuthenticated(): Promise<AuthenticatedUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function assertRole(allowedRoles: UserRole[]): Promise<AuthenticatedUser> {
  const user = await assertAuthenticated();
  if (!allowedRoles.includes(user.role as UserRole)) {
    throw new Error("FORBIDDEN: Insufficient permissions for this resource.");
  }
  return user;
}
