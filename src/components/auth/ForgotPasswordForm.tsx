"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, CheckCircle2, AlertCircle, ArrowLeft } from "lucide-react";

export default function ForgotPasswordForm({ companySlug }: { companySlug?: string }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, companySlug }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to process request");

      setSubmitted(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loginHref = companySlug ? `/c/${companySlug}/login` : "/login";

  if (submitted) {
    return (
      <div className="text-center space-y-4">
        <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-ink">Reset Link Dispatched</h3>
        <p className="text-xs text-ink-muted leading-relaxed">
          If an active account exists for <strong className="text-ink">{email}</strong>, a secure password
          reset link has been emailed. It expires in 30 minutes.
        </p>
        <div className="pt-2">
          <Link
            href={loginHref}
            className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Return to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="p-3 rounded border border-status-danger-border bg-status-danger-bg text-status-danger text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
          Registered Email
        </label>
        <div className="relative">
          <Mail className="w-4 h-4 text-ink-faint absolute left-3 top-2.5" />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="w-full pl-9 pr-3 py-2 text-xs rounded border border-border bg-white text-ink focus:ring-1 focus:ring-brand focus:border-brand"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-2.5 px-4 rounded text-xs font-semibold text-white shadow-xs transition-all disabled:opacity-50"
        style={{ backgroundColor: "var(--color-primary, #0E4E4D)" }}
      >
        {loading ? "Sending Link..." : "Send Password Reset Link"}
      </button>

      <div className="text-center pt-2">
        <Link
          href={loginHref}
          className="text-xs text-ink-muted hover:text-ink font-medium inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>
      </div>
    </form>
  );
}
