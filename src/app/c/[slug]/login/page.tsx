import { notFound } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { computeThemeTokens } from "@/lib/theme";
import LoginForm from "@/components/auth/LoginForm";
import { Card3D } from "@/components/common/Card3D";

export default async function CompanyLoginPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);

  if (!company) {
    notFound();
  }

  const tokens = computeThemeTokens(company.branding);

  return (
    <div
      className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 transition-colors duration-200"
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
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-2 relative z-10">
        <div className="flex justify-center items-center gap-2">
          {company.branding.logoUrl ? (
            <img
              src={company.branding.logoUrl}
              alt={company.name}
              className="h-10 max-w-[200px] object-contain"
            />
          ) : (
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center text-xl font-bold shadow-xs"
              style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
            >
              {company.name.charAt(0)}
            </div>
          )}
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-ink">
          {company.name}
        </h2>
        <p className="text-xs text-ink-muted max-w-sm mx-auto">
          {company.branding.tagline || "Pre-Onboarding Training & Candidate Portal"}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <Card3D maxTilt={4} scale={1.01} className="card-paper py-8 px-6 sm:px-10 shadow-md bg-surface/95 backdrop-blur-xs">
          <LoginForm companySlug={company.slug} />
        </Card3D>
      </div>
    </div>
  );
}
