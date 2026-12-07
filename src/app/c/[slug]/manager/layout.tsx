import { notFound, redirect } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { getSessionUser } from "@/lib/auth/session";
import { computeThemeTokens } from "@/lib/theme";
import ManagerNav from "@/components/manager/ManagerNav";
import { prisma } from "@/lib/db";

export default async function ManagerLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);

  if (!company) {
    notFound();
  }

  const user = await getSessionUser();

  // If not authenticated or not manager/admin, redirect to tenant login with return url
  if (!user || !["MANAGER", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
    redirect(`/c/${slug}/login?callbackUrl=/c/${slug}/manager`);
  }

  // Tenant isolation: Managers and Admins belong strictly to their own company
  if (user.role !== "SUPER_ADMIN" && user.companyId !== company.id) {
    redirect("/unauthorized");
  }

  // Quick counts for navigation badges
  const [pendingDocsCount, atRiskCandidatesCount] = await Promise.all([
    prisma.candidateDocument.count({
      where: {
        status: "UPLOADED",
        user: {
          companyId: company.id,
          role: "USER",
        },
      },
    }),
    prisma.user.count({
      where: {
        companyId: company.id,
        role: "USER",
        attempts: {
          some: {
            number: { gte: company.settings?.maxAttempts || 5 },
            passed: false,
          },
        },
      },
    }),
  ]);

  const tokens = computeThemeTokens(company.branding);

  return (
    <div
      className="min-h-screen flex flex-col bg-paper text-ink transition-colors duration-150"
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
      <ManagerNav
        slug={slug}
        companyName={company.name}
        logoUrl={company.branding.logoUrl}
        userName={user.name}
        userEmail={user.email}
        userRole={user.role}
        pendingDocsCount={pendingDocsCount}
        atRiskCount={atRiskCandidatesCount}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {children}
      </main>

      <footer className="border-t border-border bg-surface py-4 text-center text-xs text-ink-muted">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>{company.name} &bull; Pre-Onboarding Training Management Portal</span>
          <span className="text-[11px] text-ink-faint">
            Strict Multi-Tenant Scoping Enforced &bull; DPDP &amp; Audit Compliant
          </span>
        </div>
      </footer>
    </div>
  );
}
