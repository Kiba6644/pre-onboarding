import Link from "next/link";
import LoginForm from "@/components/auth/LoginForm";
import { Building2, ArrowLeft } from "lucide-react";
import { ThemeToggle } from "@/components/common/ThemeToggle";

export default function PlatformLoginPage() {
  return (
    <div className="min-h-screen relative flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-paper">
      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-2">
        <span className="text-[11px] font-mono uppercase tracking-widest text-ink-muted">
          Unified Access Gateway
        </span>
        <h2 className="text-3xl font-bold tracking-tight text-ink">
          Sign In to Portal
        </h2>
        <p className="text-xs text-ink-muted max-w-sm mx-auto">
          Sign in with your registered credentials to access your onboarding materials and assignment.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="card-paper py-8 px-6 sm:px-10 shadow-xs space-y-6">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
