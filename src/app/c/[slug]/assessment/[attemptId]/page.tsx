import { notFound, redirect } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { getSessionUser } from "@/lib/auth/session";
import { getAttemptById } from "@/lib/dal/assessments";
import { computeThemeTokens } from "@/lib/theme";
import { CandidateNavbar } from "@/components/candidate/CandidateNavbar";
import { AssessmentRunner } from "@/components/candidate/AssessmentRunner";

export default async function AssessmentRunnerPage({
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

  // If already submitted/graded, redirect to results page
  if (attempt.status === "GRADED" || attempt.status === "SUBMITTED") {
    redirect(`/c/${slug}/assessment/${attemptId}/result`);
  }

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
        <AssessmentRunner
          slug={slug}
          attempt={attempt as any}
          tokens={tokens}
        />
      </main>
    </div>
  );
}
