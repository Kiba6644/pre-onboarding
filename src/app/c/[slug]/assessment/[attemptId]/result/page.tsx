import { notFound, redirect } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { getSessionUser } from "@/lib/auth/session";
import { getAttemptById, getAssessmentForTrack } from "@/lib/dal/assessments";
import { computeThemeTokens } from "@/lib/theme";
import { CandidateNavbar } from "@/components/candidate/CandidateNavbar";
import { AssessmentResultView } from "@/components/candidate/AssessmentResultView";

export default async function AssessmentResultPage({
  params,
}: {
  params: Promise<{ slug: string; attemptId: string }>;
}) {
  const { slug, attemptId } = await params;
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

  const attempt = await getAttemptById(attemptId, user.id);
  if (!attempt) {
    notFound();
  }

  // Fetch assessment user stats to know remaining attempts
  const assessment = await getAssessmentForTrack(company.id, user.jobTrackId, user.id);

  const attemptsRemaining = assessment?.userStats?.attemptsRemaining ?? 0;
  const isLocked = assessment?.userStats?.isLocked ?? false;

  const tokens = computeThemeTokens(company.branding);

  return (
    <div
      className="min-h-screen flex flex-col transition-colors duration-200"
      style={{
        backgroundColor: tokens.bg,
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
        tokens={tokens}
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AssessmentResultView
          slug={slug}
          attempt={attempt as any}
          attemptsRemaining={attemptsRemaining}
          isLocked={isLocked}
          tokens={tokens}
        />
      </main>
    </div>
  );
}
