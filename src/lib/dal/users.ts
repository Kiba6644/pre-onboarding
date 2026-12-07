import { prisma } from "@/lib/db";
import { hashPassword, generateTemporaryPassword } from "@/lib/auth/password";
import { invalidateAllUserSessions } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email/service";
import { logAudit } from "@/lib/audit";
import { assertTenantScope, getCompanyById } from "@/lib/dal/tenant";

export interface CreateCandidateInput {
  companyId: string;
  name: string;
  email: string;
  phone?: string;
  jobTrackId?: string;
  candidateId?: string;
  joiningDate?: string | Date;
  createdBy: string; // Actor user email or ID
}

export async function createCandidate(input: CreateCandidateInput) {
  assertTenantScope(input.companyId);

  const existing = await prisma.user.findFirst({
    where: {
      companyId: input.companyId,
      email: input.email.toLowerCase().trim(),
    },
  });

  if (existing) {
    throw new Error(`User with email "${input.email}" already exists in this company.`);
  }

  const tempPassword = generateTemporaryPassword(12);
  const passwordHash = await hashPassword(tempPassword);

  const user = await prisma.user.create({
    data: {
      companyId: input.companyId,
      name: input.name.trim(),
      email: input.email.toLowerCase().trim(),
      phone: input.phone?.trim() || null,
      jobTrackId: input.jobTrackId || null,
      candidateId: input.candidateId?.trim() || null,
      joiningDate: input.joiningDate ? new Date(input.joiningDate) : null,
      passwordHash,
      mustChangePassword: true,
      role: "USER",
      status: "ACTIVE",
      createdBy: input.createdBy,
    },
    include: {
      company: true,
      jobTrack: true,
    },
  });

  // Dispatch credentials email
  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const loginUrl = user.company?.slug
    ? `${appUrl}/c/${user.company.slug}/login`
    : `${appUrl}/login`;

  await sendEmail({
    companyId: user.companyId,
    toEmail: user.email,
    subject: `Welcome to ${user.company?.name || "Pre-Onboarding"} - Your Portal Credentials`,
    templateType: "CREDENTIALS",
    variables: {
      name: user.name,
      company_name: user.company?.name || "Pre-Onboarding",
      login_url: loginUrl,
      temp_password: tempPassword,
    },
    customBody: `Hello ${user.name},\n\nYour onboarding training account has been created for ${user.company?.name || "the portal"}.\n\nLogin URL: ${loginUrl}\nEmail: ${user.email}\nTemporary Password: ${tempPassword}\n\nPlease log in and set your new permanent password before proceeding.\n\nBest regards,\nOnboarding Operations Team`,
  });

  await logAudit({
    companyId: user.companyId,
    userId: user.id,
    actorEmail: input.createdBy,
    action: "CREATE_USER",
    entityType: "USER",
    entityId: user.id,
    details: { name: user.name, email: user.email, track: user.jobTrack?.name },
  });

  return { user, tempPassword };
}

export async function resendCandidateCredentials(userId: string, actorEmail: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { company: true },
  });

  if (!user) throw new Error("Candidate not found.");

  const tempPassword = generateTemporaryPassword(12);
  const newHash = await hashPassword(tempPassword);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: newHash,
      mustChangePassword: true,
      failedLogins: 0,
      lockedUntil: null,
    },
  });

  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const loginUrl = user.company?.slug
    ? `${appUrl}/c/${user.company.slug}/login`
    : `${appUrl}/login`;

  await sendEmail({
    companyId: user.companyId,
    toEmail: user.email,
    subject: `New Credentials - ${user.company?.name || "Pre-Onboarding"}`,
    templateType: "CREDENTIALS",
    variables: {
      name: user.name,
      company_name: user.company?.name || "Pre-Onboarding",
      login_url: loginUrl,
      temp_password: tempPassword,
    },
    customBody: `Hello ${user.name},\n\nYour onboarding portal credentials have been regenerated.\n\nLogin URL: ${loginUrl}\nEmail: ${user.email}\nTemporary Password: ${tempPassword}\n\nPlease change your password on first login.`,
  });

  await logAudit({
    companyId: user.companyId,
    userId: user.id,
    actorEmail,
    action: "RESEND_CREDENTIALS",
    entityType: "USER",
    entityId: user.id,
  });

  return { success: true };
}

export async function resetCandidateAttempts(userId: string, actorEmail: string, actorId: string, reason: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { attempts: true },
  });

  if (!user) throw new Error("Candidate not found.");

  const previousCount = user.attempts.length;

  // Record AttemptReset
  await prisma.attemptReset.create({
    data: {
      userId: user.id,
      resetBy: actorId,
      previousAttemptsCount: previousCount,
      reason,
    },
  });

  // Delete previous attempt records or archive them so candidate has a clean 5 attempts
  await prisma.attempt.deleteMany({
    where: { userId: user.id },
  });

  await logAudit({
    companyId: user.companyId,
    userId: user.id,
    actorEmail,
    action: "RESET_ATTEMPTS",
    entityType: "USER",
    entityId: user.id,
    details: { previousAttemptsCount: previousCount, reason },
  });

  return { success: true, message: `Reset ${previousCount} prior attempts for ${user.name}.` };
}

export async function listCandidates(
  companyId: string,
  options?: {
    search?: string;
    jobTrackId?: string;
    status?: string;
    page?: number;
    limit?: number;
  }
) {
  assertTenantScope(companyId);

  const page = Math.max(1, options?.page || 1);
  const limit = Math.min(100, Math.max(1, options?.limit || 20));
  const skip = (page - 1) * limit;

  const where: any = {
    companyId,
    role: "USER",
  };

  if (options?.search) {
    const s = options.search.toLowerCase();
    where.OR = [
      { id: options.search },
      { name: { contains: s } },
      { email: { contains: s } },
      { candidateId: { contains: s } },
    ];
  }

  if (options?.jobTrackId && options.jobTrackId !== "ALL") {
    where.jobTrackId = options.jobTrackId;
  }

  if (options?.status && options.status !== "ALL") {
    where.status = options.status;
  }

  const [total, candidates] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        jobTrack: true,
        lessonProgress: true,
        attempts: {
          orderBy: { number: "desc" },
          take: 5,
        },
        documents: {
          include: { documentType: true },
        },
        offerLetters: {
          orderBy: { version: "desc" },
          take: 1,
        },
      },
    }),
  ]);

  // Compute stats for each candidate
  const formatted = candidates.map((c) => {
    const latestAttempt = c.attempts[0];
    const bestScore = c.attempts.reduce((max, a) => Math.max(max, a.scorePct || 0), 0);
    const passed = c.attempts.some((a) => a.passed);
    const totalProgressCount = c.lessonProgress.filter((p) => p.status === "COMPLETED").length;

    return {
      id: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      candidateId: c.candidateId,
      joiningDate: c.joiningDate,
      status: c.status,
      role: c.role,
      jobTrack: c.jobTrack ? { id: c.jobTrack.id, name: c.jobTrack.name } : null,
      attemptsCount: c.attempts.length,
      latestAttempt: latestAttempt
        ? {
            id: latestAttempt.id,
            number: latestAttempt.number,
            scorePct: latestAttempt.scorePct,
            passed: latestAttempt.passed,
            status: latestAttempt.status,
            submittedAt: latestAttempt.submittedAt,
          }
        : null,
      bestScore,
      passed,
      completedLessons: totalProgressCount,
      documentsCount: c.documents.length,
      offerLetter: c.offerLetters[0] || null,
      createdAt: c.createdAt,
    };
  });

  return {
    candidates: formatted,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
