import { notFound, redirect } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { getSessionUser } from "@/lib/auth/session";
import { listCandidateDocuments } from "@/lib/dal/documents";
import { computeThemeTokens } from "@/lib/theme";
import { prisma } from "@/lib/db";
import CandidateDocumentsView from "@/components/documents/CandidateDocumentsView";
import { CandidateNavbar } from "@/components/candidate/CandidateNavbar";

export default async function CandidateDocumentsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);

  if (!company) {
    notFound();
  }

  const sessionUser = await getSessionUser();

  // If candidate is not authenticated, redirect them to company login
  if (!sessionUser) {
    redirect(`/c/${slug}/login`);
  }

  const [{ documents, stats }, userRecord] = await Promise.all([
    listCandidateDocuments(sessionUser.id, company.id),
    prisma.user.findUnique({
      where: { id: sessionUser.id },
      include: { jobTrack: true },
    }),
  ]);

  const jobTrackName = userRecord?.jobTrack?.name || "Product Marketing";
  const tokens = computeThemeTokens(company.branding);

  return (
    <div
      className="min-h-screen text-ink bg-[var(--color-bg)] transition-colors duration-200"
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
        slug={company.slug}
        companyName={company.name}
        branding={company.branding}
        userName={sessionUser.name}
        jobTrackName={jobTrackName}
        tokens={tokens}
      />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <CandidateDocumentsView
          companySlug={company.slug}
          companyName={company.name}
          candidateName={sessionUser.name}
          candidateEmail={sessionUser.email}
          initialDocuments={documents}
          initialStats={stats}
        />
      </main>
    </div>
  );
}
