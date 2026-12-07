import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import LoginForm from "@/components/auth/LoginForm";
import { Shield, BookOpen, Award, CheckCircle2 } from "lucide-react";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { Card3D } from "@/components/common/Card3D";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    if (user.role === "SUPER_ADMIN") {
      redirect("/super-admin");
    } else if (user.company) {
      if (user.mustChangePassword) {
        redirect(`/c/${user.company.slug}/change-password`);
      } else if (user.role === "USER") {
        redirect(`/c/${user.company.slug}/dashboard`);
      } else {
        redirect(`/c/${user.company.slug}/manager`);
      }
    }
  }

  return (
    <div
      className="min-h-screen relative flex flex-col justify-between py-8 px-4 sm:px-6 lg:px-8 text-ink transition-colors duration-200 bg-[var(--color-bg)]"
    >
      {/* Top right Theme Toggle */}
      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      {/* Top Subtle Brand Bar */}
      <div className="w-full max-w-md mx-auto text-center space-y-3 pt-6 relative z-10">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary text-primary-fg shadow-xs mx-auto mb-1 transition-transform hover:scale-105">
          <BookOpen className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-muted">
            Pre-Onboarding Training Suite
          </span>
          <h1 className="text-3xl font-bold text-ink tracking-tight">
            Sign In to Your Portal
          </h1>
          <p className="text-xs text-ink-muted max-w-xs mx-auto leading-relaxed">
            Equipping you for excellence before Day One. Sign in with the credentials sent to your email.
          </p>
        </div>
      </div>

      {/* Main Login Card with 3D Depth */}
      <div className="w-full max-w-md mx-auto my-6 relative z-10">
        <Card3D maxTilt={4} scale={1.01} className="card-paper p-6 sm:p-8 shadow-md border border-border bg-surface/95 backdrop-blur-xs rounded-lg">
          <LoginForm />
        </Card3D>

        {/* Quick Testing Helper */}
        {process.env.NODE_ENV === "development" && (
          <div className="mt-4 p-3 rounded-lg bg-surface-subtle border border-border text-xs text-ink space-y-2">
            <div className="flex items-center justify-between font-semibold text-primary">
              <span>Quick Local Test Credentials:</span>
              <span className="font-mono text-[11px] font-normal text-ink-muted">Password@12345</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded bg-surface border border-border">
                <span className="text-primary font-bold block">Candidate (Pitch):</span>
                <span className="font-mono text-ink-muted select-all">candidate@acme.com</span>
              </div>
              <div className="p-2 rounded bg-surface border border-border">
                <span className="text-primary font-bold block">Manager:</span>
                <span className="font-mono text-ink-muted select-all">manager@acme.com</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Trust & Security Footnote */}
      <footer className="w-full max-w-md mx-auto text-center pb-4 text-[11px] text-ink-faint space-y-1">
        <div className="flex items-center justify-center gap-1.5 text-ink-muted">
          <Shield className="w-3.5 h-3.5 text-emerald-600" />
          <span>DPDP Act 2023 Compliant · 256-Bit TLS Encrypted Session</span>
        </div>
        <p>&copy; 2026 Enterprise Learning Systems. All rights reserved.</p>
      </footer>
    </div>
  );
}
