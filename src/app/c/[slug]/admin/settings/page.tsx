import { notFound, redirect } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { computeThemeTokens } from "@/lib/theme";
import { assertRole } from "@/lib/auth/session";
import CompanySettingsForm from "@/components/admin/CompanySettingsForm";
import { ThemeToggle } from "@/components/common/ThemeToggle";

export default async function AdminSettingsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);
  if (!company) notFound();

  let currentUser;
  try {
    currentUser = await assertRole(["ADMIN", "SUPER_ADMIN"]);
  } catch {
    redirect(`/c/${slug}/login`);
  }

  // Tenant check
  if (currentUser.role === "ADMIN" && currentUser.companyId !== company.id) {
    redirect("/unauthorized");
  }

  const tokens = computeThemeTokens(company.branding);

  return (
    <div
      className="min-h-screen text-ink pb-12 bg-[var(--color-bg)] transition-colors"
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
      <header className="bg-surface border-b border-border px-6 py-4 sticky top-0 z-40 transition-colors">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <span className="text-[11px] font-mono uppercase text-ink-muted">
              {company.name} Administration
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-ink mt-0.5">
              White-Label Branding & Rule Configuration
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            {currentUser.role === "SUPER_ADMIN" && (
              <a
                href="/super-admin"
                className="text-xs font-semibold px-3 py-1.5 rounded border border-border hover:bg-surface-subtle text-ink-muted hover:text-ink transition-colors"
              >
                Platform Super Admin
              </a>
            )}
            <a
              href={`/c/${company.slug}/manager`}
              className="text-xs font-semibold px-3 py-1.5 rounded border border-border hover:bg-surface-subtle text-ink transition-colors"
            >
              ← Back to Manager Portal
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 pt-8">
        <CompanySettingsForm company={company} />
      </main>
    </div>
  );
}
