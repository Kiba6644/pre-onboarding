import { prisma } from "@/lib/db";
import { assertTenantScope, getCompanyById } from "@/lib/dal/tenant";
import { logAudit } from "@/lib/audit";
import { sendEmail } from "@/lib/email/service";

export interface AnalyticsFilterOptions {
  jobTrackId?: string;
  dateFrom?: Date | string;
  dateTo?: Date | string;
}

export interface CompletionFunnelStep {
  id: string;
  name: string;
  count: number;
  pctOfTotal: number;
  pctOfPrevious: number;
  dropOffCount: number;
  dropOffPct: number;
}

export interface TrackBreakdown {
  trackId: string;
  trackName: string;
  candidateCount: number;
  activeCount: number;
  trainingCompletedCount: number;
  trainingCompletionRate: number;
  assessmentPassedCount: number;
  passRate: number;
  avgScore: number;
  avgAttempts: number;
  docsVerifiedCount: number;
  atRiskCount: number;
}

export interface AtRiskCandidate {
  id: string;
  name: string;
  email: string;
  candidateId: string | null;
  phone: string | null;
  jobTrackId: string | null;
  jobTrackName: string | null;
  attemptsCount: number;
  maxAttempts: number;
  bestScorePct: number;
  hasPassed: boolean;
  trainingProgressPct: number;
  daysInactive: number;
  lastActivityAt: Date;
  reasons: Array<{
    code: "ATTEMPTS_EXHAUSTED" | "STALLED_INACTIVITY" | "ASSESSMENT_FAILED_MULTIPLE";
    label: string;
    description: string;
  }>;
}

export interface ManagerAnalyticsSummary {
  kpis: {
    totalCandidates: number;
    activeCandidates: number;
    trainingCompletionRate: number;
    overallPassRate: number;
    averageScore: number;
    averageAttemptsToPass: number;
    atRiskCandidatesCount: number;
    pendingDocumentsCount: number;
    offerIssuedCount: number;
    offerAcknowledgedCount: number;
  };
  funnel: CompletionFunnelStep[];
  tracks: TrackBreakdown[];
  atRiskCandidates: AtRiskCandidate[];
  companyName: string;
}

/**
 * Computes manager dashboard analytics scoped strictly to a company tenant
 */
export async function getManagerAnalytics(
  companyId: string,
  options?: AnalyticsFilterOptions
): Promise<ManagerAnalyticsSummary> {
  assertTenantScope(companyId);

  const company = await getCompanyById(companyId);
  if (!company) {
    throw new Error(`Company with id ${companyId} not found.`);
  }

  const passMark = company.settings?.passMark ?? 85;
  const maxAttempts = company.settings?.maxAttempts ?? 5;
  const requiredDocKeys = company.settings?.requiredDocumentTypes ?? [];

  // Date filtering clause
  const dateWhere: any = {};
  if (options?.dateFrom) {
    dateWhere.gte = new Date(options.dateFrom);
  }
  if (options?.dateTo) {
    const end = new Date(options.dateTo);
    end.setHours(23, 59, 59, 999);
    dateWhere.lte = end;
  }

  // Base candidate where filter
  const candidateWhere: any = {
    companyId,
    role: "USER",
  };

  if (options?.jobTrackId && options.jobTrackId !== "ALL") {
    candidateWhere.jobTrackId = options.jobTrackId;
  }

  if (dateWhere.gte || dateWhere.lte) {
    candidateWhere.createdAt = dateWhere;
  }

  // Fetch all candidates with related progress, attempts, documents, offer letters, and job track
  const [candidates, jobTracks, documentTypes] = await Promise.all([
    prisma.user.findMany({
      where: candidateWhere,
      include: {
        jobTrack: {
          include: {
            moduleTracks: {
              include: {
                module: {
                  include: {
                    lessons: {
                      select: { id: true },
                    },
                  },
                },
              },
            },
          },
        },
        lessonProgress: true,
        attempts: {
          orderBy: { number: "asc" },
        },
        documents: {
          include: {
            documentType: true,
          },
        },
        offerLetters: {
          orderBy: { version: "desc" },
        },
      },
    }),
    prisma.jobTrack.findMany({
      where: { companyId, archived: false },
      include: {
        moduleTracks: {
          include: {
            module: {
              include: {
                lessons: {
                  select: { id: true },
                },
              },
            },
          },
        },
      },
    }),
    prisma.documentType.findMany({
      where: { companyId },
    }),
  ]);

  // Compute total lessons per job track map
  const trackLessonCountMap = new Map<string, number>();
  for (const track of jobTracks) {
    let totalLessons = 0;
    for (const mt of track.moduleTracks) {
      totalLessons += mt.module.lessons.length;
    }
    trackLessonCountMap.set(track.id, totalLessons);
  }

  const now = new Date();
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

  let totalCandidates = candidates.length;
  let activeCandidates = 0;
  let trainingCompleteCount = 0;
  let assessmentPassedCount = 0;
  let docsVerifiedCount = 0;
  let offerIssuedCount = 0;
  let offerAcknowledgedCount = 0;

  let totalAttemptsUsedByPassers = 0;
  let passerCountForAttempts = 0;
  let sumBestScores = 0;
  let scoredCandidatesCount = 0;

  const atRiskList: AtRiskCandidate[] = [];

  // Per candidate computation
  const analyzedCandidates = candidates.map((c) => {
    if (c.status === "ACTIVE") activeCandidates++;

    const totalTrackLessons = c.jobTrackId ? trackLessonCountMap.get(c.jobTrackId) || 0 : 0;
    const completedLessons = c.lessonProgress.filter((p) => p.status === "COMPLETED").length;
    const trainingProgressPct = totalTrackLessons > 0
      ? Math.min(100, Math.round((completedLessons / totalTrackLessons) * 100))
      : (completedLessons > 0 ? 100 : 0);

    const isTrainingComplete = totalTrackLessons > 0 ? completedLessons >= totalTrackLessons : completedLessons > 0;
    if (isTrainingComplete) trainingCompleteCount++;

    const passedAttempt = c.attempts.find((a) => a.passed || (a.scorePct !== null && a.scorePct >= passMark));
    const hasPassed = !!passedAttempt;
    if (hasPassed) {
      assessmentPassedCount++;
      totalAttemptsUsedByPassers += passedAttempt?.number || 1;
      passerCountForAttempts++;
    }

    const bestScorePct = c.attempts.reduce((max, a) => Math.max(max, a.scorePct ?? 0), 0);
    if (c.attempts.length > 0) {
      sumBestScores += bestScorePct;
      scoredCandidatesCount++;
    }

    // Check document status
    // Required document types for company
    const requiredTypes = documentTypes.filter((dt) => dt.required);
    const verifiedDocTypeIds = new Set(
      c.documents.filter((d) => d.status === "VERIFIED").map((d) => d.documentTypeId)
    );
    const hasAllDocsVerified = requiredTypes.length > 0
      ? requiredTypes.every((dt) => verifiedDocTypeIds.has(dt.id))
      : c.documents.length > 0 && c.documents.every((d) => d.status === "VERIFIED");

    if (hasAllDocsVerified) docsVerifiedCount++;

    const latestOffer = c.offerLetters[0];
    if (latestOffer) {
      offerIssuedCount++;
      if (latestOffer.acknowledgedAt) offerAcknowledgedCount++;
    }

    // Calculate last activity date
    const dates: Date[] = [c.updatedAt, c.createdAt];
    if (c.lastLoginAt) dates.push(c.lastLoginAt);
    for (const lp of c.lessonProgress) {
      dates.push(lp.updatedAt);
      if (lp.completedAt) dates.push(lp.completedAt);
    }
    for (const a of c.attempts) {
      dates.push(a.updatedAt);
      if (a.submittedAt) dates.push(a.submittedAt);
    }
    for (const doc of c.documents) {
      dates.push(doc.updatedAt);
    }

    const lastActivityAt = dates.reduce((latest, d) => (d > latest ? d : latest), c.createdAt);
    const diffMs = now.getTime() - lastActivityAt.getTime();
    const daysInactive = Math.floor(diffMs / (24 * 60 * 60 * 1000));

    // Determine at-risk status
    const reasons: AtRiskCandidate["reasons"] = [];

    // Condition 1: 5 attempts exhausted without passing
    if (c.attempts.length >= maxAttempts && !hasPassed) {
      reasons.push({
        code: "ATTEMPTS_EXHAUSTED",
        label: `All ${maxAttempts} attempts exhausted`,
        description: `Candidate has completed ${c.attempts.length} attempts without scoring the required ${passMark}%.`,
      });
    }

    // Condition 2: Stalled for > 7 days without finishing training/passing assessment
    if (daysInactive >= 7 && (!isTrainingComplete || !hasPassed)) {
      reasons.push({
        code: "STALLED_INACTIVITY",
        label: `Inactive for ${daysInactive} days`,
        description: `No portal activity detected since ${lastActivityAt.toISOString().split("T")[0]}.`,
      });
    }

    // Condition 3: Failed 3 or more attempts and not passed
    if (c.attempts.length >= 3 && !hasPassed && c.attempts.length < maxAttempts) {
      reasons.push({
        code: "ASSESSMENT_FAILED_MULTIPLE",
        label: `${c.attempts.length} failed attempts`,
        description: `Candidate has failed multiple attempts. Highest score so far: ${bestScorePct}%.`,
      });
    }

    const isAtRisk = reasons.length > 0;
    if (isAtRisk) {
      atRiskList.push({
        id: c.id,
        name: c.name,
        email: c.email,
        candidateId: c.candidateId,
        phone: c.phone,
        jobTrackId: c.jobTrackId,
        jobTrackName: c.jobTrack?.name ?? "Unassigned Track",
        attemptsCount: c.attempts.length,
        maxAttempts,
        bestScorePct,
        hasPassed,
        trainingProgressPct,
        daysInactive,
        lastActivityAt,
        reasons,
      });
    }

    return {
      candidate: c,
      trainingProgressPct,
      isTrainingComplete,
      hasPassed,
      bestScorePct,
      hasAllDocsVerified,
      hasOffer: !!latestOffer,
      isAtRisk,
    };
  });

  // Calculate pending document verifications count across entire company
  const pendingDocsCount = await prisma.candidateDocument.count({
    where: {
      status: "UPLOADED",
      user: {
        companyId,
        role: "USER",
        ...(options?.jobTrackId && options.jobTrackId !== "ALL" ? { jobTrackId: options.jobTrackId } : {}),
      },
    },
  });

  // Overall KPIs
  const trainingCompletionRate = totalCandidates > 0
    ? Math.round((trainingCompleteCount / totalCandidates) * 100)
    : 0;

  const candidateWithAttempts = candidates.filter((c) => c.attempts.length > 0).length;
  const overallPassRate = candidateWithAttempts > 0
    ? Math.round((assessmentPassedCount / candidateWithAttempts) * 100)
    : (totalCandidates > 0 ? Math.round((assessmentPassedCount / totalCandidates) * 100) : 0);

  const averageScore = scoredCandidatesCount > 0
    ? Math.round((sumBestScores / scoredCandidatesCount) * 10) / 10
    : 0;

  const averageAttemptsToPass = passerCountForAttempts > 0
    ? Math.round((totalAttemptsUsedByPassers / passerCountForAttempts) * 10) / 10
    : 0;

  // 5-Stage Completion Funnel:
  // 1. Started -> 2. Training Complete -> 3. Assessment Passed -> 4. Docs Verified -> 5. Offer Issued
  const funnel: CompletionFunnelStep[] = [
    {
      id: "started",
      name: "Enrolled & Started",
      count: totalCandidates,
      pctOfTotal: 100,
      pctOfPrevious: 100,
      dropOffCount: Math.max(0, totalCandidates - trainingCompleteCount),
      dropOffPct: totalCandidates > 0
        ? Math.round(((totalCandidates - trainingCompleteCount) / totalCandidates) * 100)
        : 0,
    },
    {
      id: "training_complete",
      name: "Training Complete",
      count: trainingCompleteCount,
      pctOfTotal: totalCandidates > 0 ? Math.round((trainingCompleteCount / totalCandidates) * 100) : 0,
      pctOfPrevious: totalCandidates > 0 ? Math.round((trainingCompleteCount / totalCandidates) * 100) : 0,
      dropOffCount: Math.max(0, trainingCompleteCount - assessmentPassedCount),
      dropOffPct: trainingCompleteCount > 0
        ? Math.round(((trainingCompleteCount - assessmentPassedCount) / trainingCompleteCount) * 100)
        : 0,
    },
    {
      id: "assessment_passed",
      name: "Assessment Passed",
      count: assessmentPassedCount,
      pctOfTotal: totalCandidates > 0 ? Math.round((assessmentPassedCount / totalCandidates) * 100) : 0,
      pctOfPrevious: trainingCompleteCount > 0 ? Math.round((assessmentPassedCount / trainingCompleteCount) * 100) : 0,
      dropOffCount: Math.max(0, assessmentPassedCount - docsVerifiedCount),
      dropOffPct: assessmentPassedCount > 0
        ? Math.round(((assessmentPassedCount - docsVerifiedCount) / assessmentPassedCount) * 100)
        : 0,
    },
    {
      id: "docs_verified",
      name: "Documents Verified",
      count: docsVerifiedCount,
      pctOfTotal: totalCandidates > 0 ? Math.round((docsVerifiedCount / totalCandidates) * 100) : 0,
      pctOfPrevious: assessmentPassedCount > 0 ? Math.round((docsVerifiedCount / assessmentPassedCount) * 100) : 0,
      dropOffCount: Math.max(0, docsVerifiedCount - offerIssuedCount),
      dropOffPct: docsVerifiedCount > 0
        ? Math.round(((docsVerifiedCount - offerIssuedCount) / docsVerifiedCount) * 100)
        : 0,
    },
    {
      id: "offer",
      name: "Offer Letter Issued",
      count: offerIssuedCount,
      pctOfTotal: totalCandidates > 0 ? Math.round((offerIssuedCount / totalCandidates) * 100) : 0,
      pctOfPrevious: docsVerifiedCount > 0 ? Math.round((offerIssuedCount / docsVerifiedCount) * 100) : 0,
      dropOffCount: Math.max(0, offerIssuedCount - offerAcknowledgedCount),
      dropOffPct: offerIssuedCount > 0
        ? Math.round(((offerIssuedCount - offerAcknowledgedCount) / offerIssuedCount) * 100)
        : 0,
    },
  ];

  // Track Breakdowns
  const trackBreakdowns: TrackBreakdown[] = jobTracks.map((track) => {
    const trackCandidates = analyzedCandidates.filter((ac) => ac.candidate.jobTrackId === track.id);
    const count = trackCandidates.length;
    const active = trackCandidates.filter((ac) => ac.candidate.status === "ACTIVE").length;
    const trainingDone = trackCandidates.filter((ac) => ac.isTrainingComplete).length;
    const passed = trackCandidates.filter((ac) => ac.hasPassed).length;
    const docsDone = trackCandidates.filter((ac) => ac.hasAllDocsVerified).length;
    const atRisk = trackCandidates.filter((ac) => ac.isAtRisk).length;

    const scored = trackCandidates.filter((ac) => ac.candidate.attempts.length > 0);
    const sumScore = scored.reduce((sum, ac) => sum + ac.bestScorePct, 0);
    const avgScore = scored.length > 0 ? Math.round((sumScore / scored.length) * 10) / 10 : 0;

    let passersAttemptsSum = 0;
    let passersCount = 0;
    for (const tc of trackCandidates) {
      const pAttempt = tc.candidate.attempts.find((a) => a.passed);
      if (pAttempt) {
        passersAttemptsSum += pAttempt.number;
        passersCount++;
      }
    }
    const avgAttempts = passersCount > 0 ? Math.round((passersAttemptsSum / passersCount) * 10) / 10 : 0;

    return {
      trackId: track.id,
      trackName: track.name,
      candidateCount: count,
      activeCount: active,
      trainingCompletedCount: trainingDone,
      trainingCompletionRate: count > 0 ? Math.round((trainingDone / count) * 100) : 0,
      assessmentPassedCount: passed,
      passRate: count > 0 ? Math.round((passed / count) * 100) : 0,
      avgScore,
      avgAttempts,
      docsVerifiedCount: docsDone,
      atRiskCount: atRisk,
    };
  });

  // Sort at-risk candidates by urgency (most reasons first, then days inactive desc)
  atRiskList.sort((a, b) => {
    if (b.reasons.length !== a.reasons.length) {
      return b.reasons.length - a.reasons.length;
    }
    return b.daysInactive - a.daysInactive;
  });

  return {
    kpis: {
      totalCandidates,
      activeCandidates,
      trainingCompletionRate,
      overallPassRate,
      averageScore,
      averageAttemptsToPass,
      atRiskCandidatesCount: atRiskList.length,
      pendingDocumentsCount: pendingDocsCount,
      offerIssuedCount,
      offerAcknowledgedCount,
    },
    funnel,
    tracks: trackBreakdowns,
    atRiskCandidates: atRiskList,
    companyName: company.name,
  };
}

/**
 * Fetch pending documents requiring manager review
 */
export async function getPendingDocuments(
  companyId: string,
  options?: {
    jobTrackId?: string;
    documentTypeId?: string;
    search?: string;
    status?: "UPLOADED" | "VERIFIED" | "REJECTED" | "ALL";
    page?: number;
    limit?: number;
  }
) {
  assertTenantScope(companyId);

  const page = Math.max(1, options?.page || 1);
  const limit = Math.min(100, Math.max(1, options?.limit || 25));
  const skip = (page - 1) * limit;

  const where: any = {
    user: {
      companyId,
      role: "USER",
    },
  };

  const statusFilter = options?.status || "UPLOADED";
  if (statusFilter !== "ALL") {
    where.status = statusFilter;
  }

  if (options?.jobTrackId && options.jobTrackId !== "ALL") {
    where.user.jobTrackId = options.jobTrackId;
  }

  if (options?.documentTypeId && options.documentTypeId !== "ALL") {
    where.documentTypeId = options.documentTypeId;
  }

  if (options?.search) {
    const s = options.search.toLowerCase().trim();
    where.OR = [
      { user: { name: { contains: s } } },
      { user: { email: { contains: s } } },
      { fileName: { contains: s } },
    ];
  }

  const [total, documents] = await Promise.all([
    prisma.candidateDocument.count({ where }),
    prisma.candidateDocument.findMany({
      where,
      skip,
      take: limit,
      orderBy: { updatedAt: "desc" },
      include: {
        documentType: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            candidateId: true,
            phone: true,
            jobTrack: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    }),
  ]);

  return {
    documents,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

/**
 * Review candidate document (Verify or Reject) with strict audit trail
 */
export async function reviewDocument(input: {
  documentId: string;
  reviewerId: string;
  reviewerEmail: string;
  decision: "VERIFY" | "REJECT";
  reviewNote?: string;
}) {
  const doc = await prisma.candidateDocument.findUnique({
    where: { id: input.documentId },
    include: {
      user: {
        include: { company: true },
      },
      documentType: true,
    },
  });

  if (!doc) {
    throw new Error("Document not found.");
  }

  const companyId = doc.user.companyId;
  assertTenantScope(companyId);

  if (input.decision === "REJECT" && (!input.reviewNote || input.reviewNote.trim().length < 5)) {
    throw new Error("A clear rejection reason (minimum 5 characters) is mandatory.");
  }

  const newStatus = input.decision === "VERIFY" ? "VERIFIED" : "REJECTED";
  const note = input.reviewNote?.trim() || (input.decision === "VERIFY" ? "Document verified and approved." : "");

  const updatedDoc = await prisma.candidateDocument.update({
    where: { id: input.documentId },
    data: {
      status: newStatus,
      reviewedBy: input.reviewerEmail,
      reviewNote: note,
      reviewedAt: new Date(),
    },
    include: {
      documentType: true,
      user: true,
    },
  });

  // Audit log
  await logAudit({
    companyId,
    userId: doc.userId,
    actorEmail: input.reviewerEmail,
    action: input.decision === "VERIFY" ? "DOCUMENT_VERIFIED" : "DOCUMENT_REJECTED",
    entityType: "DOCUMENT",
    entityId: doc.id,
    details: {
      documentType: doc.documentType.label,
      fileName: doc.fileName,
      decision: input.decision,
      reviewNote: note,
    },
  });

  // Dispatch rejection notification and email if rejected
  if (input.decision === "REJECT") {
    await prisma.notification.create({
      data: {
        userId: doc.userId,
        title: `Document Update Required: ${doc.documentType.label}`,
        message: `Your uploaded ${doc.documentType.label} was reviewed and rejected. Reason: "${note}". Please upload an updated copy.`,
        type: "ALERT",
        link: `/candidate/documents`,
      },
    });

    try {
      const appUrl = process.env.APP_URL || "http://localhost:3000";
      const slug = doc.user.company?.slug;
      const portalUrl = slug ? `${appUrl}/c/${slug}/candidate/documents` : `${appUrl}/candidate/documents`;

      await sendEmail({
        companyId,
        toEmail: doc.user.email,
        subject: `Action Required: Document Update for ${doc.documentType.label}`,
        templateType: "DOCUMENT_REJECTED",
        variables: {
          name: doc.user.name,
          company_name: doc.user.company?.name || "Pre-Onboarding Portal",
          doc_label: doc.documentType.label,
          rejection_reason: note,
          upload_url: portalUrl,
        },
        customBody: `Hello ${doc.user.name},\n\nYour submitted ${doc.documentType.label} was reviewed and requires correction.\n\nReviewer feedback:\n"${note}"\n\nPlease re-upload a compliant document via the portal: ${portalUrl}\n\nBest regards,\nOnboarding Operations Team`,
      });
    } catch (emailErr) {
      console.error("Failed to send document rejection email:", emailErr);
    }
  }

  return updatedDoc;
}

/**
 * Fetches complete 360-degree candidate dossier for manager inspection drawer & printable PDF
 */
export async function getCandidateFullDetails(candidateId: string, companyId: string) {
  assertTenantScope(companyId);

  const candidate = await prisma.user.findFirst({
    where: {
      id: candidateId,
      companyId,
      role: "USER",
    },
    include: {
      company: true,
      jobTrack: {
        include: {
          moduleTracks: {
            orderBy: { sortOrder: "asc" },
            include: {
              module: {
                include: {
                  lessons: {
                    orderBy: { sortOrder: "asc" },
                  },
                },
              },
            },
          },
          assessments: {
            where: { status: "PUBLISHED" },
            take: 1,
          },
        },
      },
      lessonProgress: {
        include: {
          lesson: {
            include: {
              module: true,
            },
          },
        },
      },
      attempts: {
        orderBy: { number: "desc" },
        include: {
          answers: {
            include: {
              question: true,
            },
          },
        },
      },
      attemptResets: {
        orderBy: { createdAt: "desc" },
        include: {
          author: {
            select: { name: true, email: true },
          },
        },
      },
      documents: {
        orderBy: { createdAt: "desc" },
        include: {
          documentType: true,
        },
      },
      offerLetters: {
        orderBy: { version: "desc" },
      },
      auditLogs: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });

  if (!candidate) return null;

  // Compute lesson totals
  let totalTrackLessons = 0;
  if (candidate.jobTrack) {
    for (const mt of candidate.jobTrack.moduleTracks) {
      totalTrackLessons += mt.module.lessons.length;
    }
  }

  const completedLessons = candidate.lessonProgress.filter((lp) => lp.status === "COMPLETED").length;
  const progressPct = totalTrackLessons > 0
    ? Math.min(100, Math.round((completedLessons / totalTrackLessons) * 100))
    : (completedLessons > 0 ? 100 : 0);

  const bestScore = candidate.attempts.reduce((max, a) => Math.max(max, a.scorePct ?? 0), 0);
  const passed = candidate.attempts.some((a) => a.passed);

  return {
    ...candidate,
    totalTrackLessons,
    completedLessons,
    progressPct,
    bestScore,
    passed,
  };
}
