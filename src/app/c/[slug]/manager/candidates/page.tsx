import { notFound } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { listCandidates } from "@/lib/dal/users";
import { prisma } from "@/lib/db";
import CandidatesTable from "@/components/manager/CandidatesTable";
import { Users, UserPlus, Download } from "lucide-react";

export default async function ManagerCandidatesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);

  if (!company) {
    notFound();
  }

  // Fetch candidates and job tracks
  const [candidatesResult, jobTracks] = await Promise.all([
    listCandidates(company.id, { limit: 100 }),
    prisma.jobTrack.findMany({
      where: { companyId: company.id, archived: false },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Candidate Directory &amp; Progress
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-surface-subtle text-ink-muted border border-border">
              {candidatesResult.total} Total
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            Track individual progress, evaluate assessment scores, manage attempt quotas, and inspect candidate dossiers.
          </p>
        </div>
      </div>

      {/* Candidates Table Component */}
      <CandidatesTable
        candidates={candidatesResult.candidates as any}
        jobTracks={jobTracks}
        companySlug={slug}
      />
    </div>
  );
}
