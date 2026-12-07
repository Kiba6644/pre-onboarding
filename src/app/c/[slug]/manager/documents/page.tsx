import { notFound } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { getPendingDocuments } from "@/lib/dal/analytics";
import { prisma } from "@/lib/db";
import DocumentReviewQueue from "@/components/manager/DocumentReviewQueue";
import { FileCheck2 } from "lucide-react";

export default async function ManagerDocumentsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);

  if (!company) {
    notFound();
  }

  const [docsResult, jobTracks] = await Promise.all([
    getPendingDocuments(company.id, { status: "ALL", limit: 100 }),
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
              Candidate Document Verification Queue
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200">
              {docsResult.documents.filter((d: any) => d.status === "UPLOADED").length} Pending
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            Review uploaded identification cards, education certificates, and proofs. Approved documents satisfy pre-onboarding compliance.
          </p>
        </div>
      </div>

      {/* Review Queue Component */}
      <DocumentReviewQueue
        initialDocuments={docsResult.documents as any}
        jobTracks={jobTracks}
        companySlug={slug}
      />
    </div>
  );
}
