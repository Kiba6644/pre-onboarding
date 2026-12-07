import { redirect } from "next/navigation";
import { assertRole } from "@/lib/auth/session";
import { listAllCompanies } from "@/lib/dal/tenant";
import { prisma } from "@/lib/db";
import SuperAdminClientView from "@/components/admin/SuperAdminClientView";
import { ThemeToggle } from "@/components/common/ThemeToggle";

export default async function SuperAdminPage() {
  let user;
  try {
    user = await assertRole(["SUPER_ADMIN"]);
  } catch {
    redirect("/login");
  }

  const [companies, totalCandidates, totalAttempts, recentAudits] = await Promise.all([
    listAllCompanies(),
    prisma.user.count({ where: { role: "USER" } }),
    prisma.attempt.count(),
    prisma.auditLog.findMany({
      take: 25,
      orderBy: { createdAt: "desc" },
      include: { company: true },
    }),
  ]);

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-ink pb-12 transition-colors">
      <header className="bg-surface border-b border-border px-6 py-4 sticky top-0 z-40 transition-colors">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-emerald-600 dark:bg-emerald-400" />
            <div>
              <span className="text-[10px] uppercase font-mono tracking-wider text-ink-muted">
                Platform Multi-Tenant Control
              </span>
              <h1 className="text-xl font-bold tracking-tight text-ink">
                Super Admin Operations Center
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="font-mono text-ink-muted hidden sm:inline">{user.email}</span>
            <ThemeToggle />
            <form action="/api/auth/logout" method="POST">
              <button
                type="submit"
                className="px-3 py-1.5 rounded border border-border text-ink hover:bg-surface-subtle font-medium transition-colors"
              >
                Sign Out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 pt-8 space-y-8">
        {/* Platform KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="card-paper p-4 space-y-1">
            <span className="text-xs text-ink-muted">Active Tenant Companies</span>
            <div className="text-2xl font-mono font-bold text-ink">{companies.length}</div>
            <span className="text-[10px] text-ink-muted">Fully isolated data</span>
          </div>

          <div className="card-paper p-4 space-y-1">
            <span className="text-xs text-ink-muted">Total Candidates Across Tenants</span>
            <div className="text-2xl font-mono font-bold text-ink">{totalCandidates}</div>
            <span className="text-[10px] text-ink-muted">Enrolled candidates</span>
          </div>

          <div className="card-paper p-4 space-y-1">
            <span className="text-xs text-ink-muted">Total Assessment Attempts</span>
            <div className="text-2xl font-mono font-bold text-ink">{totalAttempts}</div>
            <span className="text-[10px] text-ink-muted">AI & auto-graded attempts</span>
          </div>

          <div className="card-paper p-4 space-y-1">
            <span className="text-xs text-ink-muted">Audit Trail Records</span>
            <div className="text-2xl font-mono font-bold text-ink">{recentAudits.length}+</div>
            <span className="text-[10px] text-emerald-700">Security compliant</span>
          </div>
        </div>

        {/* Client Interactive View (Create Company, Companies Table, Audit Log) */}
        <SuperAdminClientView
          initialCompanies={companies}
          initialAudits={recentAudits as any}
        />
      </main>
    </div>
  );
}
