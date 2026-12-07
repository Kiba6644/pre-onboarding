"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, X, AlertCircle, ArrowLeft, ShieldCheck } from "lucide-react";

export default function ResetPasswordForm({
  token,
  companySlug,
}: {
  token: string;
  companySlug?: string;
}) {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rules = [
    { label: "At least 10 characters long", valid: newPassword.length >= 10 },
    { label: "At least one uppercase letter (A-Z)", valid: /[A-Z]/.test(newPassword) },
    { label: "At least one lowercase letter (a-z)", valid: /[a-z]/.test(newPassword) },
    { label: "At least one number (0-9)", valid: /[0-9]/.test(newPassword) },
    { label: "At least one special character (!@#$%^&*)", valid: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(newPassword) },
  ];

  const allRulesValid = rules.every((r) => r.valid);
  const passwordsMatch = newPassword === confirmPassword && confirmPassword.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError("Reset token is missing from the URL.");
      return;
    }
    if (!allRulesValid) {
      setError("Please satisfy all password criteria.");
      return;
    }
    if (!passwordsMatch) {
      setError("Passwords do not match.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword, confirmPassword }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reset password");

      router.push(data.loginUrl || `/c/${companySlug}/login`);
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loginHref = companySlug ? `/c/${companySlug}/login` : "/login";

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
          New Password
        </label>
        <input
          type="password"
          required
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Enter new strong password"
          className="w-full px-3 py-2 text-xs rounded border border-border bg-white text-ink focus:ring-1 focus:ring-brand focus:border-brand"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
          Confirm New Password
        </label>
        <input
          type="password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Re-enter new password"
          className="w-full px-3 py-2 text-xs rounded border border-border bg-white text-ink focus:ring-1 focus:ring-brand focus:border-brand"
        />
      </div>

      <div className="p-3 rounded bg-surface-subtle border border-border-subtle space-y-1.5">
        <span className="text-[11px] font-mono font-semibold text-ink-muted block uppercase tracking-wider">
          Password Requirements
        </span>
        {rules.map((rule, idx) => (
          <div key={idx} className="flex items-center gap-2 text-xs">
            {rule.valid ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <X className="w-3.5 h-3.5 text-ink-faint" />
            )}
            <span className={rule.valid ? "text-emerald-800 font-medium" : "text-ink-muted"}>
              {rule.label}
            </span>
          </div>
        ))}
      </div>

      <button
        type="submit"
        disabled={loading || !allRulesValid || !passwordsMatch}
        className="w-full py-2.5 px-4 rounded text-xs font-semibold text-white shadow-xs transition-all flex items-center justify-center gap-2 disabled:opacity-40"
        style={{ backgroundColor: "var(--color-primary, #0E4E4D)" }}
      >
        <ShieldCheck className="w-4 h-4" />
        {loading ? "Updating Password..." : "Set New Password"}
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
