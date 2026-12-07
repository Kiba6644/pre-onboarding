import { notFound, redirect } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { getSessionUser } from "@/lib/auth/session";
import { getModulesForTrack } from "@/lib/dal/modules";
import { getAssessmentForTrack } from "@/lib/dal/assessments";
import { computeThemeTokens } from "@/lib/theme";
import { prisma } from "@/lib/db";
import { CandidateNavbar } from "@/components/candidate/CandidateNavbar";
import { ContinueHero } from "@/components/candidate/ContinueHero";
import { CurriculumGrid } from "@/components/candidate/CurriculumGrid";
import { Award, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import Link from "next/link";
import { Card3D } from "@/components/common/Card3D";

export default async function CandidateDashboardPage({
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

  // Verify tenant membership
  if (user.companyId && user.companyId !== company.id) {
    redirect(`/c/${slug}/login`);
  }

  // Get job track details
  let jobTrackName: string | null = null;
  if (user.jobTrackId) {
    const track = await prisma.jobTrack.findUnique({
      where: { id: user.jobTrackId },
    });
    jobTrackName = track?.name || null;
  }

  // Fetch modules with user progress
  const modules = await getModulesForTrack(company.id, user.jobTrackId, user.id);

  // Fetch assessment and user attempts
  const assessment = await getAssessmentForTrack(company.id, user.jobTrackId, user.id);

  // Find candidate's "continue where left off" lesson
  let continueModule: any = null;
  let continueLesson: any = null;
  let continueTotalLessons = 1;

  for (const mod of modules) {
    const inProgress = mod.lessons.find(
      (l: any) => l.progress?.status === "IN_PROGRESS"
    );
    if (inProgress) {
      continueModule = mod;
      continueLesson = inProgress;
      continueTotalLessons = mod.totalLessons;
      break;
    }
  }

  if (!continueLesson) {
    for (const mod of modules) {
      const notStarted = mod.lessons.find(
        (l: any) => l.progress?.status !== "COMPLETED"
      );
      if (notStarted) {
        continueModule = mod;
        continueLesson = notStarted;
        continueTotalLessons = mod.totalLessons;
        break;
      }
    }
  }

  const tokens = computeThemeTokens(company.branding);
  const userStats = assessment?.userStats;
  const hasPassed = Boolean(userStats?.hasPassed);
  const attemptsCount = userStats?.completedAttemptsCount ?? 0;
  const maxAttempts = assessment?.maxAttempts ?? 5;
  const rawBestScore = (userStats as any)?.bestScore;
  const scoreDisplay = typeof rawBestScore === "number" ? rawBestScore.toFixed(1) : "85";
  const isLocked = Boolean(userStats?.isLocked);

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

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Welcome Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-ink-muted">
              <span>{company.name}</span>
              <span>/</span>
              <span>{jobTrackName || "Product Marketing"}</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-ink mt-1">
              Welcome, {user.name}
            </h1>
            <p className="text-sm text-ink-muted mt-0.5">
              {company.branding.tagline || "Equipping you for excellence before Day One."}
            </p>
          </div>
        </div>

        {/* Continue Hero (If user has an active lesson) */}
        {continueModule && continueLesson && (
          <ContinueHero
            slug={slug}
            module={continueModule}
            lesson={continueLesson}
            totalLessonsInModule={continueTotalLessons}
            tokens={tokens}
          />
        )}

        {/* Training Material Section (Front & Center) */}
        <div className="space-y-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink">
              Training Material
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Complete your assigned modules before taking the final assessment.
            </p>
          </div>

          <CurriculumGrid slug={slug} modules={modules} tokens={tokens} />
        </div>

        {/* Final Assessment Card (Clean & Quiet, Below Modules with 3D Depth) */}
        <Card3D
          maxTilt={3}
          scale={1.01}
          className="card-paper p-6 sm:p-7 bg-surface border border-border rounded-lg shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-6 hover:border-primary/50 transition-all group relative overflow-hidden"
        >
          <div className="space-y-1.5 max-w-xl">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-primary-light text-primary border border-primary/20">
                <Award className="w-3 h-3" /> Final Assessment
              </span>
              <span className="text-xs font-mono text-ink-muted">
                {assessment?.passMark ?? 85}% Passing Threshold · {maxAttempts} Attempts
              </span>
            </div>
            <h3 className="text-xl font-bold tracking-tight text-ink group-hover:text-primary transition-colors">
              {assessment?.title || "Final Product Pitch Assessment"}
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Includes foundational questions, a written pitch, and a 90-second spoken pitch.
            </p>
          </div>

          <div className="flex flex-col sm:items-end justify-center gap-2.5 shrink-0">
            <Link
              href={
                hasPassed
                  ? `/c/${slug}/assessment`
                  : userStats?.inProgressAttemptId
                  ? `/c/${slug}/assessment/${userStats.inProgressAttemptId}`
                  : `/c/${slug}/assessment`
              }
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md text-xs font-semibold text-white transition-all shadow-xs hover:opacity-95 active:scale-95 cursor-pointer"
              style={{ backgroundColor: tokens.primary }}
            >
              <Award className="w-3.5 h-3.5" />
              <span>
                {hasPassed
                  ? "View Assessment Results"
                  : userStats?.inProgressAttemptId
                  ? "Resume Assessment →"
                  : "Take Assessment →"}
              </span>
            </Link>

            <div className="text-xs font-mono text-ink-muted">
              {hasPassed ? (
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Passed ({scoreDisplay}%)
                </span>
              ) : isLocked ? (
                <span className="text-red-700 dark:text-red-400 font-semibold flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> Attempts Exhausted ({attemptsCount}/{maxAttempts})
                </span>
              ) : userStats?.inProgressAttemptId ? (
                <span className="text-amber-600 dark:text-amber-400 font-semibold">
                  Attempt {attemptsCount + 1} of {maxAttempts} (In Progress)
                </span>
              ) : (
                <span>
                  Attempt: {attemptsCount} of {maxAttempts}
                </span>
              )}
            </div>
          </div>
        </Card3D>
      </main>
    </div>
  );
}
