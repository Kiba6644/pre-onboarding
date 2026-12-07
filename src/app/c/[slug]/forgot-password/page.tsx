import { notFound } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { computeThemeTokens } from "@/lib/theme";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export default async function ForgotPasswordPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);
  if (!company) notFound();

  const tokens = computeThemeTokens(company.branding);

  return (
    <div
      className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8"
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
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-2">
        <h2 className="text-2xl font-bold tracking-tight text-ink">
          Reset Your Account Password
        </h2>
        <p className="text-xs text-ink-muted max-w-sm mx-auto">
          Enter your registered email address and we will dispatch a single-use 30-minute password reset link.
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="card-paper py-8 px-6 sm:px-10 shadow-xs">
          <ForgotPasswordForm companySlug={company.slug} />
        </div>
      </div>
    </div>
  );
}
