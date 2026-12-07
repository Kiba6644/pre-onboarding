import { notFound, redirect } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { getSessionUser } from "@/lib/auth/session";
import { getModuleById } from "@/lib/dal/modules";
import { computeThemeTokens } from "@/lib/theme";
import { prisma } from "@/lib/db";
import { CandidateNavbar } from "@/components/candidate/CandidateNavbar";
import { LessonViewer } from "@/components/candidate/LessonViewer";

export default async function CandidateModulePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; id: string }>;
  searchParams: Promise<{ lesson?: string }>;
}) {
  const { slug, id } = await params;
  const { lesson: lessonParam } = await searchParams;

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

  const moduleData = await getModuleById(id, user.id);
  if (!moduleData) {
    notFound();
  }

  // Get job track name if assigned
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
        <LessonViewer
          slug={slug}
          module={moduleData as any}
          initialLessonId={lessonParam}
          tokens={tokens}
        />
      </main>
    </div>
  );
}
