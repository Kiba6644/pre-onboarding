import { notFound, redirect } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { getSessionUser } from "@/lib/auth/session";
import { getAssessmentForTrack } from "@/lib/dal/assessments";
import { computeThemeTokens } from "@/lib/theme";
import { prisma } from "@/lib/db";
import { CandidateNavbar } from "@/components/candidate/CandidateNavbar";
import { AssessmentIntro } from "@/components/candidate/AssessmentIntro";

export default async function CandidateAssessmentPage({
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

  const assessment = await getAssessmentForTrack(company.id, user.jobTrackId, user.id);

  if (!assessment) {
    return (
      <div className="min-h-screen flex flex-col bg-surface-subtle">
        <CandidateNavbar
          slug={slug}
          companyName={company.name}
          branding={company.branding}
          userName={user.name}
          tokens={computeThemeTokens(company.branding)}
        />
        <div className="max-w-xl mx-auto my-20 p-8 card-paper text-center space-y-4">
          <h2 className="text-xl font-bold tracking-tight text-ink">No Assessment Configured</h2>
          <p className="text-xs text-ink-muted">
            An evaluation has not yet been assigned to your track. Please contact your manager or check back shortly.
          </p>
        </div>
      </div>
    );
  }

  let jobTrackName: string | null = null;
  if (user.jobTrackId) {
    const track = await prisma.jobTrack.findUnique({
      where: { id: user.jobTrackId },
    });
    jobTrackName = track?.name || null;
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
        jobTrackName={jobTrackName}
        tokens={tokens}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AssessmentIntro
          slug={slug}
          assessment={assessment as any}
          jobTrackName={jobTrackName}
          tokens={tokens}
        />
      </main>
    </div>
  );
}
