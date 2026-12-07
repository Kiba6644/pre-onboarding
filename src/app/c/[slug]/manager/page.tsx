import { notFound } from "next/navigation";
import Link from "next/link";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { getManagerAnalytics, getPendingDocuments } from "@/lib/dal/analytics";
import KpiCards from "@/components/manager/KpiCards";
import CompletionFunnel from "@/components/manager/CompletionFunnel";
import AtRiskCandidates from "@/components/manager/AtRiskCandidates";
import {
  FileCheck2,
  Users,
  Download,
  ArrowRight,
  TrendingUp,
  Layers,
  CheckCircle2,
} from "lucide-react";

export default async function ManagerOverviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);

  if (!company) {
    notFound();
  }

  // Fetch overview analytics and pending docs
  const [analytics, pendingDocs] = await Promise.all([
    getManagerAnalytics(company.id),
    getPendingDocuments(company.id, { status: "UPLOADED", limit: 5 }),
  ]);

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Manager Overview &amp; Analytics
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            Real-time candidate progression, assessment performance, and onboarding bottlenecks.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href={`/c/${slug}/manager/candidates`}
            className="px-3.5 py-2 text-xs font-semibold text-ink bg-surface border border-border hover:bg-surface-subtle rounded-md transition-colors flex items-center gap-1.5"
          >
            <Users className="w-3.5 h-3.5 text-brand" />
            <span>View All Candidates</span>
          </Link>

          <a
            href="/api/reports/excel"
            className="px-3.5 py-2 text-xs font-semibold text-white bg-brand hover:opacity-95 rounded-md transition-all flex items-center gap-1.5 shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </a>
        </div>
      </div>

      {/* KPI Metric Strip */}
      <KpiCards metrics={analytics.kpis} />

      {/* Funnel & At-Risk Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Completion Funnel */}
        <CompletionFunnel funnel={analytics.funnel} />

        {/* At-Risk Candidates */}
        <AtRiskCandidates candidates={analytics.atRiskCandidates} />
      </div>

      {/* Job Track Breakdown & Pending Documents Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Track Performance Breakdown */}
        <div className="lg:col-span-2 card-paper p-5 sm:p-6">
          <div className="flex items-center justify-between pb-4 border-b border-border">
            <div>
              <h2 className="text-base font-bold tracking-tight text-ink">
                Job Track Performance Breakdown
              </h2>
              <p className="text-xs text-ink-muted">
                Cohort progress and pass rates across assigned specializations.
              </p>
            </div>
            <span className="text-xs font-mono font-medium text-ink-faint">
              {analytics.tracks.length} Active Tracks
            </span>
          </div>

          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface-subtle border-b border-border text-ink-muted font-semibold uppercase tracking-wider text-[10px]">
                  <th className="p-2.5">Track Name</th>
                  <th className="p-2.5 text-center">Candidates</th>
                  <th className="p-2.5 text-center">Training Complete</th>
                  <th className="p-2.5 text-center">Pass Rate</th>
                  <th className="p-2.5 text-right">Avg Score</th>
                  <th className="p-2.5 text-center">At-Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {analytics.tracks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-ink-muted">
                      No job tracks created yet.
                    </td>
                  </tr>
                ) : (
                  analytics.tracks.map((t) => (
                    <tr key={t.trackId} className="hover:bg-surface-subtle/50 transition-colors">
                      <td className="p-2.5 font-semibold text-ink">{t.trackName}</td>
                      <td className="p-2.5 text-center font-mono">{t.candidateCount}</td>
                      <td className="p-2.5 text-center font-mono">
                        {t.trainingCompletionRate}% ({t.trainingCompletedCount})
                      </td>
                      <td className="p-2.5 text-center">
                        <span
                          className={`font-mono font-bold ${
                            t.passRate >= 70 ? "text-status-success" : "text-status-warning"
                          }`}
                        >
                          {t.passRate}%
                        </span>
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-ink">
                        {t.avgScore}%
                      </td>
                      <td className="p-2.5 text-center">
                        {t.atRiskCount > 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-status-danger-bg text-status-danger border border-status-danger-border">
                            {t.atRiskCount}
                          </span>
                        ) : (
                          <span className="text-ink-faint">0</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pending Document Queue Shortcut */}
        <div className="card-paper p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-accent" />
                <h2 className="text-base font-bold tracking-tight text-ink">
                  Document Review Queue
                </h2>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                {pendingDocs.total} Pending
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {pendingDocs.documents.length === 0 ? (
                <div className="py-8 text-center text-xs text-ink-muted">
                  <CheckCircle2 className="w-6 h-6 mx-auto text-status-success mb-1" />
                  <p className="font-semibold text-ink">Queue is completely clear!</p>
                  <p className="text-ink-faint text-[11px]">All uploaded documents have been reviewed.</p>
                </div>
              ) : (
                pendingDocs.documents.map((d: any) => (
                  <div
                    key={d.id}
                    className="p-3 bg-surface-subtle border border-border-subtle rounded-md text-xs space-y-1"
                  >
                    <div className="flex justify-between items-start">
                      <span className="font-semibold text-ink">{d.user.name}</span>
                      <span className="text-[10px] font-medium text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-xs">
                        {d.documentType.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-muted truncate">{d.fileName}</div>
                    <div className="text-[10px] text-ink-faint">
                      Uploaded {new Date(d.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-border mt-4">
            <Link
              href={`/c/${slug}/manager/documents`}
              className="w-full py-2 px-3 text-xs font-semibold text-ink bg-surface border border-border hover:bg-surface-subtle rounded-md transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Open Document Review Queue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
