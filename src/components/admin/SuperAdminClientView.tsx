"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ParsedCompany } from "@/lib/dal/tenant";
import {
  Building2,
  Plus,
  Settings,
  ShieldAlert,
  Search,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

export default function SuperAdminClientView({
  initialCompanies,
  initialAudits,
}: {
  initialCompanies: ParsedCompany[];
  initialAudits: any[];
}) {
  const [companies, setCompanies] = useState<ParsedCompany[]>(initialCompanies);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newPrimary, setNewPrimary] = useState("#0E4E4D");
  const [newAccent, setNewAccent] = useState("#D97706");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          slug: newSlug,
          branding: { primaryColor: newPrimary, accentColor: newAccent },
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create company");

      setCompanies([data.company, ...companies]);
      setShowCreateModal(false);
      setNewName("");
      setNewSlug("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Companies Section */}
      <div className="card-paper p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-ink">Tenant Companies</h2>
            <p className="text-xs text-ink-muted">
              Manage white-labeled corporate clients and their isolated tenant environments.
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-3.5 py-2 text-xs font-semibold rounded bg-ink text-[var(--color-bg)] dark:bg-white dark:text-neutral-900 hover:opacity-90 transition-all flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" /> Onboard New Company
          </button>
        </div>

        {/* Modal: Create Company */}
        {showCreateModal && (
          <div className="p-4 rounded border border-border bg-surface-subtle space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-semibold text-ink">Onboard New Corporate Tenant</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-xs text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>

            {error && (
              <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-700 text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleCreateCompany} className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-ink-muted uppercase mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Zenith Corp"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (!newSlug) {
                      setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, "-"));
                    }
                  }}
                  className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-ink-muted uppercase mb-1">
                  URL Slug (/c/:slug)
                </label>
                <input
                  type="text"
                  required
                  placeholder="zenith"
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value.toLowerCase())}
                  className="w-full px-3 py-1.5 text-xs font-mono rounded border border-border bg-surface text-ink"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-ink-muted uppercase mb-1">
                  Primary Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={newPrimary}
                    onChange={(e) => setNewPrimary(e.target.value)}
                    className="w-7 h-7 rounded cursor-pointer border border-border bg-surface"
                  />
                  <input
                    type="text"
                    value={newPrimary}
                    onChange={(e) => setNewPrimary(e.target.value)}
                    className="w-20 px-2 py-1 text-xs font-mono rounded border border-border bg-surface text-ink"
                  />
                </div>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-1.5 px-3 rounded text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {loading ? "Creating..." : "Save & Initialize Tenant"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Companies Table */}
        <div className="overflow-x-auto border border-border rounded">
          <table className="w-full text-left border-collapse table-dense">
            <thead>
              <tr>
                <th>Company</th>
                <th>URL Slug</th>
                <th>Primary Brand</th>
                <th>Pass Mark</th>
                <th>Attempts</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="font-semibold text-ink">{c.name}</div>
                    <div className="text-[11px] text-ink-muted">
                      {c.settings?.terminologyLabels?.candidate
                        ? `${c.settings.terminologyLabels.candidate} Track`
                        : "Standard Onboarding"}
                    </div>
                  </td>
                  <td>
                    <span className="font-mono text-xs bg-surface-subtle px-2 py-0.5 rounded border border-border-subtle">
                      /c/{c.slug}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-border"
                        style={{ backgroundColor: c.branding.primaryColor }}
                      />
                      <span className="font-mono text-xs">{c.branding.primaryColor}</span>
                    </div>
                  </td>
                  <td className="font-mono text-xs font-bold">{c.settings.passMark}%</td>
                  <td className="font-mono text-xs">{c.settings.maxAttempts} attempts</td>
                  <td>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded font-bold bg-emerald-100 text-emerald-800">
                      {c.status}
                    </span>
                  </td>
                  <td className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/c/${c.slug}/admin/settings`}
                        className="p-1 rounded text-ink-muted hover:text-ink hover:bg-surface-subtle"
                        title="Configure Branding & Rules"
                      >
                        <Settings className="w-3.5 h-3.5" />
                      </Link>
                      <Link
                        href={`/c/${c.slug}/login`}
                        target="_blank"
                        className="p-1 rounded text-ink-muted hover:text-ink hover:bg-surface-subtle"
                        title="Open Portal Login"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Platform-Wide Audit Log */}
      <div className="card-paper p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-ink">Platform Audit Log</h2>
          <p className="text-xs text-ink-muted">
            Immutable chronological security record for logins, credential resends, attempt resets, and settings updates.
          </p>
        </div>

        <div className="overflow-x-auto border border-border rounded">
          <table className="w-full text-left border-collapse table-dense">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Actor</th>
                <th>Company</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {initialAudits.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-4 text-ink-muted text-xs">
                    No platform audit events recorded yet.
                  </td>
                </tr>
              ) : (
                initialAudits.map((a: any) => (
                  <tr key={a.id}>
                    <td className="font-mono text-[11px] text-ink-muted">
                      {new Date(a.createdAt).toLocaleString()}
                    </td>
                    <td className="font-semibold text-xs text-ink">{a.actorEmail}</td>
                    <td>
                      <span className="text-xs font-mono text-ink-muted">
                        {a.company?.name || "Platform"}
                      </span>
                    </td>
                    <td>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded font-bold bg-surface-subtle text-ink">
                        {a.action}
                      </span>
                    </td>
                    <td className="text-xs font-mono text-ink-muted">{a.entityType}</td>
                    <td className="text-[11px] font-mono text-ink-muted max-w-xs truncate">
                      {typeof a.details === "string" ? a.details : JSON.stringify(a.details)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
