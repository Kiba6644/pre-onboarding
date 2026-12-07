import { notFound, redirect } from "next/navigation";
import { getCompanyBySlug } from "@/lib/dal/tenant";
import { computeThemeTokens } from "@/lib/theme";
import { getSessionUser } from "@/lib/auth/session";
import ChangePasswordForm from "@/components/auth/ChangePasswordForm";

export default async function ChangePasswordPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);
  const user = await getSessionUser();

  if (!company) notFound();
  if (!user) {
    redirect(`/c/${slug}/login`);
  }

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
        <span className="text-[11px] font-mono uppercase tracking-wider text-amber-700 bg-amber-50 px-2.5 py-1 rounded border border-amber-200">
          Action Required: First Login Security
        </span>
        <h2 className="text-2xl font-bold tracking-tight text-ink pt-1">
          Set Your Permanent Password
        </h2>
        <p className="text-xs text-ink-muted max-w-sm mx-auto">
          Welcome, {user.name}. For security compliance, please replace your temporary password
          before entering the onboarding curriculum.
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="card-paper py-8 px-6 sm:px-10 shadow-xs">
          <ChangePasswordForm userEmail={user.email} />
        </div>
      </div>
    </div>
  );
}
