"use client";

import React, { useState } from "react";
import { ParsedCompany } from "@/lib/dal/tenant";
import { getContrastRatio } from "@/lib/theme";
import CurriculumCourseManager from "./CurriculumCourseManager";
import {
  Save,
  CheckCircle2,
  AlertCircle,
  Sliders,
  Palette,
  FileCheck,
  Mail,
  Type,
  BookOpen,
} from "lucide-react";

export default function CompanySettingsForm({ company }: { company: ParsedCompany }) {
  const [name, setName] = useState(company.name);
  const [tagline, setTagline] = useState(company.branding.tagline || "");
  const [logoUrl, setLogoUrl] = useState(company.branding.logoUrl || "");
  const [primaryColor, setPrimaryColor] = useState(company.branding.primaryColor);
  const [accentColor, setAccentColor] = useState(company.branding.accentColor);

  // Rules
  const [passMark, setPassMark] = useState(company.settings.passMark);
  const [maxAttempts, setMaxAttempts] = useState(company.settings.maxAttempts);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(
    company.settings.timeLimitSec ? Math.round(company.settings.timeLimitSec / 60) : 60
  );
  const [autoGateOffer, setAutoGateOffer] = useState(company.settings.autoGateOfferLetterOnPass);

  // Terminology
  const [candidateLabel, setCandidateLabel] = useState(
    company.settings.terminologyLabels?.candidate || "Candidate"
  );
  const [jobTrackLabel, setJobTrackLabel] = useState(
    company.settings.terminologyLabels?.jobTrack || "Job Track"
  );

  // Document Checklist
  const allDocOptions = [
    { key: "PAN_CARD", label: "PAN Card" },
    { key: "AADHAAR_CARD", label: "Aadhaar Card" },
    { key: "10TH_MARKS_CARD", label: "10th Marks Card" },
    { key: "12TH_MARKS_CARD", label: "12th Marks Card" },
    { key: "PRESENT_ADDRESS_PROOF", label: "Present Address Proof" },
    { key: "PERMANENT_ADDRESS_PROOF", label: "Permanent Address Proof" },
    { key: "VOTER_ID", label: "Voter ID" },
    { key: "DRIVING_LICENSE", label: "Driving License" },
  ];

  const [requiredDocs, setRequiredDocs] = useState<string[]>(
    company.settings.requiredDocumentTypes || []
  );

  const toggleDocRequired = (key: string) => {
    if (requiredDocs.includes(key)) {
      setRequiredDocs(requiredDocs.filter((k) => k !== key));
    } else {
      setRequiredDocs([...requiredDocs, key]);
    }
  };

  const [activeTab, setActiveTab] = useState<"branding" | "rules" | "documents" | "terminology" | "curriculum">("branding");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const contrastRatio = getContrastRatio(primaryColor, "#FAF8F5").toFixed(2);
  const isContrastPass = parseFloat(contrastRatio) >= 4.5;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    setError(null);

    try {
      const res = await fetch(`/api/companies/${company.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          branding: {
            logoUrl,
            primaryColor,
            accentColor,
            tagline,
          },
          settings: {
            passMark: Number(passMark),
            maxAttempts: Number(maxAttempts),
            timeLimitSec: timeLimitMinutes ? timeLimitMinutes * 60 : null,
            autoGateOfferLetterOnPass: autoGateOffer,
            requiredDocumentTypes: requiredDocs,
            terminologyLabels: {
              candidate: candidateLabel,
              jobTrack: jobTrackLabel,
            },
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update company settings.");

      setSuccess(true);
      setTimeout(() => setSuccess(false), 4000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card-paper p-6 space-y-6">
      {/* Settings Navigation */}
      <div className="flex items-center gap-2 border-b border-border-subtle pb-3 overflow-x-auto">
        {[
          { id: "branding", label: "Branding & Colors", icon: Palette },
          { id: "rules", label: "Assessment Rules", icon: Sliders },
          { id: "documents", label: "Required Documents", icon: FileCheck },
          { id: "terminology", label: "Terminology & Labels", icon: Type },
          { id: "curriculum", label: "Courses & Assignments", icon: BookOpen },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? "bg-brand text-brand-fg shadow-xs"
                : "text-ink-muted hover:text-ink hover:bg-surface-subtle"
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "curriculum" ? (
        <div className="pt-2">
          <CurriculumCourseManager company={company} />
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
        {error && (
          <div className="p-3 rounded border border-status-danger-border bg-status-danger-bg text-status-danger text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-3 rounded border border-status-success-border bg-status-success-bg text-status-success text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Settings updated successfully! The new configuration and theme apply immediately.</span>
          </div>
        )}

        {/* Tab 1: Branding */}
        {activeTab === "branding" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Tagline / Hero Headline
                </label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                Logo Image URL (Optional)
              </label>
              <input
                type="text"
                placeholder="https://example.com/logo.png"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border-subtle">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-ink-muted uppercase">
                  Primary Brand Color
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer border border-border bg-surface"
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="px-3 py-1.5 font-mono text-xs rounded border border-border bg-surface text-ink w-28"
                  />
                  <span
                    className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded ${
                      isContrastPass
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                    }`}
                  >
                    {contrastRatio}:1 {isContrastPass ? "✓ AA Pass" : "⚠ Low Contrast"}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-ink-muted uppercase">
                  Accent Color
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer border border-border bg-surface"
                  />
                  <input
                    type="text"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="px-3 py-1.5 font-mono text-xs rounded border border-border bg-surface text-ink w-28"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Rules */}
        {activeTab === "rules" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Passing Score Threshold (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={passMark}
                  onChange={(e) => setPassMark(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono rounded border border-border bg-surface text-ink"
                />
                <span className="text-[11px] text-ink-muted">Default: 85%</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Maximum Attempts
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono rounded border border-border bg-surface text-ink"
                />
                <span className="text-[11px] text-ink-muted">Default: 5 attempts</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Time Limit (Minutes)
                </label>
                <input
                  type="number"
                  min={10}
                  max={300}
                  value={timeLimitMinutes}
                  onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono rounded border border-border bg-surface text-ink"
                />
                <span className="text-[11px] text-ink-muted">Leave empty for unlimited</span>
              </div>
            </div>

            <div className="pt-2 border-t border-border-subtle">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoGateOffer}
                  onChange={(e) => setAutoGateOffer(e.target.checked)}
                  className="rounded border-border text-brand focus:ring-brand"
                />
                <span className="text-xs text-ink font-medium">
                  Gate Offer Letter on Passing Score (Require ≥{passMark}% before offer letter can be downloaded)
                </span>
              </label>
            </div>
          </div>
        )}

        {/* Tab 3: Required Documents */}
        {activeTab === "documents" && (
          <div className="space-y-3">
            <p className="text-xs text-ink-muted">
              Select which documents candidates are required to submit during onboarding. Unchecked items
              remain optional.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              {allDocOptions.map((doc) => {
                const isRequired = requiredDocs.includes(doc.key);
                return (
                  <label
                    key={doc.key}
                    className={`flex items-center justify-between p-3 rounded border cursor-pointer transition-all ${
                      isRequired
                        ? "border-brand bg-brand-light/30"
                        : "border-border hover:bg-surface-subtle"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={isRequired}
                        onChange={() => toggleDocRequired(doc.key)}
                        className="rounded border-border text-brand focus:ring-brand"
                      />
                      <span className="text-xs font-medium text-ink">{doc.label}</span>
                    </div>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                        isRequired
                          ? "bg-brand text-brand-fg"
                          : "bg-surface-subtle text-ink-muted"
                      }`}
                    >
                      {isRequired ? "REQUIRED" : "OPTIONAL"}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 4: Terminology */}
        {activeTab === "terminology" && (
          <div className="space-y-4">
            <p className="text-xs text-ink-muted">
              Customize portal terminology to match your organization's internal lexicon.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Candidate Label (e.g. "Candidate", "Trainee", "New Hire")
                </label>
                <input
                  type="text"
                  value={candidateLabel}
                  onChange={(e) => setCandidateLabel(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Job Track Label (e.g. "Job Track", "Domain", "Cohort")
                </label>
                <input
                  type="text"
                  value={jobTrackLabel}
                  onChange={(e) => setJobTrackLabel(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink"
                />
              </div>
            </div>
          </div>
        )}

        {/* Submit Bar */}
        <div className="pt-4 border-t border-border-subtle flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 rounded text-xs font-semibold text-white shadow-xs transition-all flex items-center gap-2 disabled:opacity-50"
            style={{ backgroundColor: "var(--color-primary, #0E4E4D)" }}
          >
            <Save className="w-3.5 h-3.5" />
            {loading ? "Saving Company Settings..." : "Save Settings & Update Theme"}
          </button>
        </div>
      </form>
    )}
  </div>
);
}
