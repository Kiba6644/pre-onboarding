"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, ArrowRight, Mail, AlertCircle } from "lucide-react";

export default function WorkspaceFinder() {
  const router = useRouter();
  const [workspaceSlug, setWorkspaceSlug] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSlugSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const clean = workspaceSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!clean) {
      setError("Please enter your organization's workspace name or URL slug.");
      return;
    }

    setLoading(true);
    router.push(`/c/${clean}/login`);
  };

  return (
    <div className="space-y-5">
      <div className="text-center space-y-1">
        <h2 className="text-base font-semibold text-ink">Find your Workspace</h2>
        <p className="text-xs text-ink-muted">
          Enter the workspace slug provided in your onboarding email.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded border border-status-danger-border bg-status-danger-bg text-status-danger text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSlugSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
            Organization Workspace URL
          </label>
          <div className="flex items-center rounded border border-border bg-white overflow-hidden focus-within:ring-1 focus-within:ring-ink focus-within:border-ink">
            <span className="pl-3 text-xs text-ink-faint font-mono select-none">
              /c/
            </span>
            <input
              type="text"
              required
              autoFocus
              value={workspaceSlug}
              onChange={(e) => setWorkspaceSlug(e.target.value.toLowerCase())}
              placeholder="acme"
              className="flex-1 px-1.5 py-2.5 text-xs font-mono text-ink bg-transparent focus:outline-none"
            />
          </div>
          <span className="text-[11px] text-ink-faint block mt-1">
            Example: For Acme Global, enter <strong className="font-mono text-ink">acme</strong>
          </span>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-4 rounded text-xs font-semibold bg-ink text-white hover:bg-black transition-all flex items-center justify-center gap-2 shadow-xs disabled:opacity-50"
        >
          {loading ? "Navigating to Workspace..." : "Continue to Organization Login"}
          {!loading && <ArrowRight className="w-3.5 h-3.5" />}
        </button>
      </form>

      <div className="pt-3 border-t border-border-subtle text-center text-xs text-ink-muted">
        <span>Are you a platform administrator? </span>
        <a href="/login" className="text-ink font-semibold hover:underline">
          Sign In Here
        </a>
      </div>
    </div>
  );
}
