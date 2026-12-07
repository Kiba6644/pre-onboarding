"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, Lock, Mail, ArrowRight, UserCheck, ShieldCheck } from "lucide-react";

export default function LoginForm({ companySlug }: { companySlug?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          companySlug,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Authentication failed.");
      }

      // Redirect to target destination (forced change password or dashboard)
      router.push(data.redirectUrl || "/");
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("Password@12345");
    setError(null);
  };

  const forgotPasswordHref = companySlug
    ? `/c/${companySlug}/forgot-password`
    : "/forgot-password";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="p-3 rounded border border-status-danger-border bg-status-danger-bg text-status-danger text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{error}</span>
        </div>
      )}

      {/* Quick Fill Pills */}
      {process.env.NODE_ENV === "development" && (
        <div className="flex items-center justify-between pb-1 text-[11px] text-ink-muted">
          <span>One-Click Autofill:</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleQuickFill("candidate@acme.com")}
              className="px-2 py-0.5 rounded bg-surface-subtle hover:bg-brand-light hover:text-brand border border-border text-[10px] font-medium transition-colors"
            >
              Candidate
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill("manager@acme.com")}
              className="px-2 py-0.5 rounded bg-surface-subtle hover:bg-brand-light hover:text-brand border border-border text-[10px] font-medium transition-colors"
            >
              Manager
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill("admin@acme.com")}
              className="px-2 py-0.5 rounded bg-surface-subtle hover:bg-brand-light hover:text-brand border border-border text-[10px] font-medium transition-colors"
            >
              Admin
            </button>
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
          Work Email Address
        </label>
        <div className="relative">
          <Mail className="w-4 h-4 text-ink-faint absolute left-3 top-2.5" />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="candidate@acme.com"
            className="w-full pl-9 pr-3 py-2 text-xs rounded border border-border bg-surface text-ink focus:ring-1 focus:ring-brand focus:border-brand"
          />
        </div>
      </div>

      <div>
        <div className="flex justify-between items-center mb-1">
          <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider">
            Password
          </label>
          <Link
            href={forgotPasswordHref}
            className="text-xs text-brand hover:underline font-medium"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <Lock className="w-4 h-4 text-ink-faint absolute left-3 top-2.5" />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter temporary or permanent password"
            className="w-full pl-9 pr-3 py-2 text-xs rounded border border-border bg-surface text-ink focus:ring-1 focus:ring-brand focus:border-brand"
          />
        </div>
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-4 rounded text-xs font-semibold text-white shadow-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          style={{ backgroundColor: "var(--color-primary, #0E4E4D)" }}
        >
          {loading ? "Authenticating..." : "Sign In to Portal"}
          {!loading && <ArrowRight className="w-3.5 h-3.5" />}
        </button>
      </div>
    </form>
  );
}
