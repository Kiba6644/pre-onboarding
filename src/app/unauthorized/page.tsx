import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col justify-center items-center px-6 py-12">
      <div className="card-paper max-w-md w-full p-8 text-center space-y-5 shadow-xs">
        <div className="w-12 h-12 rounded-full bg-red-100 text-red-700 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>

        <div className="space-y-2">
          <span className="text-[11px] font-mono uppercase tracking-widest text-red-700 font-bold">
            403 · Access Denied
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Unauthorized Organization Access
          </h1>
          <p className="text-xs text-ink-muted leading-relaxed">
            Your authenticated account does not possess permission to access this organization's
            isolated workspace or administration settings.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
          <Link
            href="/"
            className="px-4 py-2 rounded text-xs font-semibold bg-ink text-white hover:bg-black transition-all flex items-center justify-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Return to My Portal
          </Link>
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="w-full sm:w-auto px-4 py-2 rounded text-xs font-semibold border border-border text-ink hover:bg-surface-subtle transition-all"
            >
              Sign Out
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
