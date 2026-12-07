import { notFound, redirect } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { getSessionUser } from "@/lib/auth/session";
import { getModulesForTrack } from "@/lib/dal/modules";
import { getAssessmentForTrack } from "@/lib/dal/assessments";
import { computeThemeTokens } from "@/lib/theme";
import { prisma } from "@/lib/db";
import { CandidateNavbar } from "@/components/candidate/CandidateNavbar";
import { JourneyRail } from "@/components/candidate/JourneyRail";
import { User, Mail, Calendar, Hash, Briefcase, Building2, ShieldCheck, ArrowRight, FileText, Award, KeyRound } from "lucide-react";
import Link from "next/link";

export default async function CandidateProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);

  if (!company) {
    notFound();
  }

  const user = await getSessionUser();
  if (!user) {
    redirect(`/c/${slug}/login`);
  }

  if (user.companyId && user.companyId !== company.id) {
    redirect(`/c/${slug}/login`);
  }

  let jobTrackName: string | null = null;
  if (user.jobTrackId) {
    const track = await prisma.jobTrack.findUnique({
      where: { id: user.jobTrackId },
    });
    jobTrackName = track?.name || null;
  }

  const modules = await getModulesForTrack(company.id, user.jobTrackId, user.id);
  const assessment = await getAssessmentForTrack(company.id, user.jobTrackId, user.id);

  const requiredDocsCount = await prisma.documentType.count({
    where: { companyId: company.id, required: true },
  });
  const uploadedDocsCount = await prisma.candidateDocument.count({
    where: {
      userId: user.id,
      status: { in: ["UPLOADED", "VERIFIED"] },
    },
  });

  const offerLetter = await prisma.offerLetter.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  let totalLessonsAll = 0;
  let completedLessonsAll = 0;
  modules.forEach((m) => {
    totalLessonsAll += m.totalLessons;
    completedLessonsAll += m.completedLessons;
  });
  const totalModulePercent =
    totalLessonsAll > 0 ? Math.round((completedLessonsAll / totalLessonsAll) * 100) : 0;

  const tokens = computeThemeTokens(company.branding);

  return (
    <div
      className="min-h-screen flex flex-col transition-colors duration-200 bg-[var(--color-bg)]"
      style={{
        ["--color-primary" as any]: tokens.primary,
        ["--color-primary-hover" as any]: tokens.primaryHover,
        ["--color-primary-light" as any]: tokens.primaryLight,
        ["--color-primary-fg" as any]: tokens.primaryFg,
        ["--color-accent" as any]: tokens.accent,
        ["--color-accent-hover" as any]: tokens.accentHover,
        ["--color-accent-light" as any]: tokens.accentLight,
        ["--color-accent-fg" as any]: tokens.accentFg,
      }}
    >
      <CandidateNavbar
        slug={slug}
        companyName={company.name}
        branding={company.branding}
        userName={user.name}
        jobTrackName={jobTrackName}
        tokens={tokens}
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs font-mono text-ink-muted">
          <Link href={`/c/${slug}/dashboard`} className="hover:text-ink transition-colors">
            {company.name}
          </Link>
          <span>/</span>
          <span className="text-ink font-semibold">Candidate Profile & Journey</span>
        </div>

        {/* Profile Header Card */}
        <div className="card-paper p-6 sm:p-8 bg-surface border border-border rounded-lg shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold shadow-xs text-white"
                style={{ backgroundColor: tokens.primary }}
              >
                {user.name.charAt(0)}
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-ink">{user.name}</h1>
                <p className="text-xs text-ink-muted flex items-center gap-1.5 mt-0.5">
                  <Mail className="w-3.5 h-3.5" />
                  {user.email}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-surface-subtle border border-border text-ink">
                    <Briefcase className="w-3 h-3 text-primary" />
                    {jobTrackName || "General Track"}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <ShieldCheck className="w-3 h-3" />
                    Candidate
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/c/${slug}/change-password`}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-border bg-surface hover:bg-surface-subtle text-ink transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5 text-primary" />
                <span>Change Password</span>
              </Link>
              <Link
                href={`/c/${slug}/documents`}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-border bg-surface hover:bg-surface-subtle text-ink transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Upload Documents</span>
              </Link>
              <Link
                href={`/c/${slug}/assessment`}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md text-white transition-opacity hover:opacity-90 shadow-xs"
                style={{ backgroundColor: tokens.primary }}
              >
                <Award className="w-3.5 h-3.5" />
                <span>Final Assessment</span>
              </Link>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="p-3.5 rounded bg-surface-subtle border border-border space-y-1">
              <span className="text-[11px] font-mono uppercase text-ink-muted flex items-center gap-1">
                <Hash className="w-3.5 h-3.5" /> Candidate ID
              </span>
              <p className="font-semibold text-ink font-mono">{user.candidateId || "Not Assigned"}</p>
            </div>

            <div className="p-3.5 rounded bg-surface-subtle border border-border space-y-1">
              <span className="text-[11px] font-mono uppercase text-ink-muted flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Joining Date
              </span>
              <p className="font-semibold text-ink">
                {user.joiningDate
                  ? new Date(user.joiningDate).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : "To Be Confirmed"}
              </p>
            </div>

            <div className="p-3.5 rounded bg-surface-subtle border border-border space-y-1">
              <span className="text-[11px] font-mono uppercase text-ink-muted flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> Organization
              </span>
              <p className="font-semibold text-ink">{company.name}</p>
            </div>

            <div className="p-3.5 rounded bg-surface-subtle border border-border space-y-1">
              <span className="text-[11px] font-mono uppercase text-ink-muted flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Compliance Status
              </span>
              <p className="font-semibold text-ink">
                {uploadedDocsCount >= requiredDocsCount ? (
                  <span className="text-emerald-700 dark:text-emerald-400">All Required Uploaded</span>
                ) : (
                  <span className="text-amber-700 dark:text-amber-400">
                    {uploadedDocsCount} / {requiredDocsCount} Uploaded
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Onboarding Journey Rail Section */}
        <div className="card-paper p-6 sm:p-8 bg-surface border border-border rounded-lg shadow-xs">
          <JourneyRail
            slug={slug}
            modulesProgress={{
              total: modules.length,
              completed: modules.filter((m) => m.progressPct === 100).length,
              percent: totalModulePercent,
            }}
            assessmentProgress={{
              hasPassed: assessment?.userStats?.hasPassed ?? false,
              attemptsCount: assessment?.userStats?.completedAttemptsCount ?? 0,
              maxAttempts: assessment?.maxAttempts ?? 5,
              bestScore: (assessment?.userStats as any)?.bestScore ?? null,
              isLocked: assessment?.userStats?.isLocked ?? false,
            }}
            documentsProgress={{
              uploadedCount: uploadedDocsCount,
              requiredCount: requiredDocsCount,
            }}
            offerLetterProgress={{
              isAvailable: !!offerLetter,
              isAcknowledged: !!offerLetter?.acknowledgedAt,
            }}
            tokens={tokens}
          />
        </div>
      </main>
    </div>
  );
}
