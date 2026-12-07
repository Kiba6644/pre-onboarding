import { notFound } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { computeThemeTokens } from "@/lib/theme";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { slug } = await params;
  const { token } = await searchParams;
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
          Choose a New Password
        </h2>
        <p className="text-xs text-ink-muted max-w-sm mx-auto">
          Please enter and confirm your new password below.
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="card-paper py-8 px-6 sm:px-10 shadow-xs">
          <ResetPasswordForm token={token || ""} companySlug={company.slug} />
        </div>
      </div>
    </div>
  );
}
