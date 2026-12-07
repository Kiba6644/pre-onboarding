import { notFound } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { prisma } from "@/lib/db";
import ReportsExportCenter from "@/components/manager/ReportsExportCenter";
import { FileSpreadsheet, Download } from "lucide-react";

export default async function ManagerReportsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);

  if (!company) {
    notFound();
  }

  const [candidates, jobTracks] = await Promise.all([
    prisma.user.findMany({
      where: { companyId: company.id, role: "USER" },
      select: {
        id: true,
        name: true,
        email: true,
        jobTrack: {
          select: { name: true },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.jobTrack.findMany({
      where: { companyId: company.id, archived: false },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
          Executive Reports &amp; Export Center
        </h1>
        <p className="text-xs sm:text-sm text-ink-muted mt-1">
          Generate comprehensive audit workbooks in Microsoft Excel (.xlsx) and executive candidate dossiers in printable PDF/HTML.
        </p>
      </div>

      {/* Reports Export Center Component */}
      <ReportsExportCenter
        candidates={candidates}
        jobTracks={jobTracks}
        companySlug={slug}
      />
    </div>
  );
}
