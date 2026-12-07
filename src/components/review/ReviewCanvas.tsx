"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  computeThemeTokens,
  getContrastRatio,
  ensureContrast,
} from "@/lib/theme";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Award,
  ChevronRight,
  Search,
  Filter,
  Download,
  Upload,
  RefreshCw,
  Mic,
  Square,
  Volume2,
  ShieldAlert,
  AlertCircle,
  Eye,
  Sliders,
  Check,
  Building2,
  ArrowRight,
  ExternalLink,
} from "lucide-react";

export default function ReviewCanvas({ currentUser }: { currentUser?: any }) {
  const [selectedTheme, setSelectedTheme] = useState<"acme" | "apex" | "custom">("acme");
  const [customPrimary, setCustomPrimary] = useState("#0E4E4D");
  const [customAccent, setCustomAccent] = useState("#D97706");
  const [activeTab, setActiveTab] = useState<"tokens" | "candidate" | "assessment" | "manager">("tokens");

  // Sample Themes
  const themes = {
    acme: {
      name: "Acme Global (Ink-Teal & Warm Amber)",
      primary: "#0E4E4D",
      accent: "#D97706",
      tagline: "Equipping you for excellence before Day One.",
    },
    apex: {
      name: "Apex Labs (Midnight Obsidian & Crimson)",
      primary: "#182333",
      accent: "#DC2626",
      tagline: "Precision onboarding for clinical & technical leaders.",
    },
    custom: {
      name: "Custom Brand Playground",
      primary: customPrimary,
      accent: customAccent,
      tagline: "Live customized enterprise brand theme.",
    },
  };

  const currentThemeConfig = themes[selectedTheme];
  const tokens = computeThemeTokens({
    primaryColor: currentThemeConfig.primary,
    accentColor: currentThemeConfig.accent,
  });

  const contrastPrimaryOnBg = getContrastRatio(tokens.primary, tokens.bg).toFixed(2);
  const contrastAccentOnBg = getContrastRatio(tokens.accent, tokens.bg).toFixed(2);

  // Assessment Runner state simulation
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [hasRecordedAudio, setHasRecordedAudio] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, any>>({
    0: "opt-2",
    1: ["chk-1", "chk-3"],
  });

  // Manager Table state simulation
  const [selectedCandidate, setSelectedCandidate] = useState<any>(null);
  const [searchFilter, setSearchFilter] = useState("");
  const [trackFilter, setTrackFilter] = useState("ALL");

  return (
    <div
      className="min-h-screen text-ink transition-colors duration-200"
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
      {/* Top Bar / Theme & Review Switcher */}
      <header className="sticky top-0 z-50 bg-white border-b border-border shadow-xs px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: tokens.primary }}
            />
            <div>
              <span className="text-xs uppercase tracking-widest font-mono text-ink-muted">
                Internal Development & Audit Canvas
              </span>
              <h1 className="text-base font-semibold text-ink flex items-center gap-2">
                Design & Experience Review Canvas
                <span className="text-xs px-2 py-0.5 rounded bg-brand-light text-brand font-medium">
                  calm editorial · working software
                </span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Theme Switcher Pills */}
            <div className="flex items-center gap-2 bg-surface-subtle p-1 rounded-lg border border-border">
              <button
                onClick={() => setSelectedTheme("acme")}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-all ${
                  selectedTheme === "acme"
                    ? "bg-white text-ink shadow-xs border border-border"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Acme Global
              </button>
              <button
                onClick={() => setSelectedTheme("apex")}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-all ${
                  selectedTheme === "apex"
                    ? "bg-white text-ink shadow-xs border border-border"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Apex Labs
              </button>
              <button
                onClick={() => setSelectedTheme("custom")}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-all ${
                  selectedTheme === "custom"
                    ? "bg-white text-ink shadow-xs border border-border"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Custom Theme
              </button>
            </div>

            <Link
              href="/"
              className="text-xs font-semibold px-3 py-1.5 rounded border border-border hover:bg-surface-subtle text-ink"
            >
              Exit Canvas
            </Link>
          </div>
        </div>

        {/* Custom Hex Selector Bar (if custom selected) */}
        {selectedTheme === "custom" && (
          <div className="max-w-7xl mx-auto mt-2 pt-2 border-t border-border-subtle flex items-center gap-6 text-xs">
            <div className="flex items-center gap-2">
              <label className="text-ink-muted font-medium">Primary Hex:</label>
              <input
                type="color"
                value={customPrimary}
                onChange={(e) => setCustomPrimary(e.target.value)}
                className="w-6 h-6 rounded cursor-pointer border border-border"
              />
              <input
                type="text"
                value={customPrimary}
                onChange={(e) => setCustomPrimary(e.target.value)}
                className="px-2 py-1 font-mono text-xs border border-border rounded w-24 bg-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-ink-muted font-medium">Accent Hex:</label>
              <input
                type="color"
                value={customAccent}
                onChange={(e) => setCustomAccent(e.target.value)}
                className="w-6 h-6 rounded cursor-pointer border border-border"
              />
              <input
                type="text"
                value={customAccent}
                onChange={(e) => setCustomAccent(e.target.value)}
                className="px-2 py-1 font-mono text-xs border border-border rounded w-24 bg-white"
              />
            </div>
            <span className="text-ink-muted">
              Auto-adjusted for WCAG AA contrast against warm paper (`#FAF8F5`).
            </span>
          </div>
        )}

        {/* Review Nav Tabs */}
        <div className="max-w-7xl mx-auto mt-3 flex items-center gap-1 border-t border-border-subtle pt-2">
          {[
            { id: "tokens", label: "1. Token & Contrast Engine" },
            { id: "candidate", label: "2. Candidate Dashboard" },
            { id: "assessment", label: "3. Assessment Runner" },
            { id: "manager", label: "4. Manager Candidates Table" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 text-xs font-semibold rounded-t border-b-2 transition-colors ${
                activeTab === tab.id
                  ? "border-brand text-brand bg-brand-light/50 font-bold"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Review Viewport */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* TAB 1: DESIGN TOKEN & THEME SYSTEM */}
        {activeTab === "tokens" && (
          <div className="space-y-8">
            <div className="border-b border-border pb-4">
              <span className="text-xs uppercase font-mono tracking-wider text-ink-muted">
                Section 12 Foundation
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-ink mt-1">
                Dynamic Theme Tokens & Contrast Enforcement
              </h2>
              <p className="text-sm text-ink-muted max-w-3xl mt-1">
                Every tenant company supplies just one primary and one accent color. All tints,
                hovers, surfaces, and high-contrast text shades are generated dynamically via
                WCAG AA mathematical ratios without modifying application source code.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="card-paper p-4 space-y-3">
                <span className="text-xs font-mono uppercase text-ink-muted">Primary Brand</span>
                <div
                  className="h-16 rounded flex items-center justify-center font-mono text-sm font-semibold shadow-inner"
                  style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
                >
                  {tokens.primary}
                </div>
                <div className="text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Hover Shade:</span>
                    <span className="font-mono">{tokens.primaryHover}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Light Tint:</span>
                    <span className="font-mono">{tokens.primaryLight}</span>
                  </div>
                  <div className="flex justify-between items-center pt-1 border-t border-border-subtle">
                    <span className="text-ink-muted">Contrast on Paper:</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800">
                      {contrastPrimaryOnBg}:1 (AA Pass)
                    </span>
                  </div>
                </div>
              </div>

              <div className="card-paper p-4 space-y-3">
                <span className="text-xs font-mono uppercase text-ink-muted">Accent Brand</span>
                <div
                  className="h-16 rounded flex items-center justify-center font-mono text-sm font-semibold shadow-inner"
                  style={{ backgroundColor: tokens.accent, color: tokens.accentFg }}
                >
                  {tokens.accent}
                </div>
                <div className="text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Hover Shade:</span>
                    <span className="font-mono">{tokens.accentHover}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Light Tint:</span>
                    <span className="font-mono">{tokens.accentLight}</span>
                  </div>
                  <div className="flex justify-between items-center pt-1 border-t border-border-subtle">
                    <span className="text-ink-muted">Contrast on Paper:</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 text-amber-800">
                      {contrastAccentOnBg}:1
                    </span>
                  </div>
                </div>
              </div>

              <div className="card-paper p-4 space-y-3">
                <span className="text-xs font-mono uppercase text-ink-muted">Surfaces & Hairlines</span>
                <div className="space-y-2">
                  <div className="p-2 rounded bg-paper border border-border flex justify-between text-xs">
                    <span>Paper Background</span>
                    <span className="font-mono text-ink-muted">#FAF8F5</span>
                  </div>
                  <div className="p-2 rounded bg-white border border-border flex justify-between text-xs">
                    <span>Card Surface</span>
                    <span className="font-mono text-ink-muted">#FFFFFF</span>
                  </div>
                  <div className="p-2 rounded bg-surface-subtle border border-border-subtle flex justify-between text-xs">
                    <span>Subtle Track Surface</span>
                    <span className="font-mono text-ink-muted">#F4F1EA</span>
                  </div>
                </div>
              </div>

              <div className="card-paper p-4 space-y-3">
                <span className="text-xs font-mono uppercase text-ink-muted">Typography Stack</span>
                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-ink-muted block text-[10px] uppercase font-mono">
                      Display Headings
                    </span>
                    <p className="font-sans font-semibold text-sm leading-tight text-ink">
                      Instrument Sans (Modern Grotesque, -0.025em tracking)
                    </p>
                  </div>
                  <div>
                    <span className="text-ink-muted block text-[10px] uppercase font-mono">
                      Body & Interface
                    </span>
                    <p className="font-sans text-xs text-ink">
                      Instrument Sans / Hanken Grotesk
                    </p>
                  </div>
                  <div>
                    <span className="text-ink-muted block text-[10px] uppercase font-mono">
                      Scores, Tables & IDs
                    </span>
                    <p className="font-mono text-xs text-ink font-semibold">
                      JetBrains Mono / Geist Mono
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CANDIDATE DASHBOARD REVIEW */}
        {activeTab === "candidate" && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono text-ink-muted">
                  <span>{currentThemeConfig.name.split(" ")[0]}</span>
                  <span>/</span>
                  <span>Engineering & Full-Stack Track</span>
                </div>
                <h2 className="text-3xl font-bold tracking-tight text-ink mt-1">
                  Welcome, Arjun Sharma
                </h2>
                <p className="text-sm text-ink-muted mt-0.5">
                  {currentThemeConfig.tagline}
                </p>
              </div>

              <div className="flex items-center gap-3 bg-surface px-4 py-2 rounded border border-border shadow-xs">
                <div className="text-right">
                  <span className="text-[10px] uppercase font-mono text-ink-muted block">
                    Passing Criteria
                  </span>
                  <span className="text-xs font-bold text-ink">
                    85% Threshold · 5 Attempts
                  </span>
                </div>
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center font-mono text-xs font-bold"
                  style={{ backgroundColor: tokens.primaryLight, color: tokens.primary }}
                >
                  85%
                </div>
              </div>
            </div>

            <div
              className="p-6 rounded-lg border border-border shadow-xs flex flex-wrap items-center justify-between gap-6"
              style={{ backgroundColor: tokens.primaryLight }}
            >
              <div className="space-y-1 max-w-xl">
                <span
                  className="text-[11px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded"
                  style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
                >
                  Continue Where You Left Off
                </span>
                <h3 className="text-xl font-bold tracking-tight text-ink pt-1">
                  Module 2: Production Code Conventions & Git Branching SOP
                </h3>
                <p className="text-xs text-ink-muted">
                  Lesson 3 of 5 · Video lesson resumed at 04:35 (78% watched)
                </p>
              </div>
              <button
                className="px-5 py-2.5 rounded text-xs font-semibold flex items-center gap-2 shadow-xs transition-transform active:scale-95"
                style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
              >
                Resume Lesson <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: ASSESSMENT RUNNER REVIEW */}
        {activeTab === "assessment" && (
          <div className="space-y-6 max-w-4xl mx-auto">
            <div className="card-paper p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
                  Final Role Assessment · Attempt 1 of 5
                </span>
                <h3 className="text-lg font-bold tracking-tight text-ink">
                  Full-Stack Engineering & System Design Examination
                </h3>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Autosaved 10s ago</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-mono font-semibold px-3 py-1 rounded bg-surface-subtle border border-border">
                  <Clock className="w-3.5 h-3.5 text-ink-muted" />
                  <span>42:18 remaining</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: MANAGER CANDIDATES TABLE REVIEW */}
        {activeTab === "manager" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { label: "Active Candidates", val: "48", note: "+6 this week", icon: Building2 },
                { label: "Curriculum Completion", val: "72.4%", note: "Avg 3.2 days", icon: BookOpen },
                { label: "Assessment Pass Rate", val: "88.6%", note: "Target: ≥85%", icon: Award },
                { label: "Avg Attempts to Pass", val: "1.8", note: "Max allowed: 5", icon: RefreshCw },
                { label: "Pending Doc Reviews", val: "7", note: "3 urgent (Aadhaar)", icon: FileText, alert: true },
              ].map((kpi, idx) => (
                <div key={idx} className="card-paper p-3.5 space-y-1">
                  <div className="flex justify-between items-center text-ink-muted">
                    <span className="text-[11px] font-medium">{kpi.label}</span>
                    <kpi.icon className="w-3.5 h-3.5 text-ink-faint" />
                  </div>
                  <div className="text-xl font-mono font-bold text-ink">{kpi.val}</div>
                  <div className={`text-[10px] font-medium ${kpi.alert ? "text-amber-700" : "text-ink-muted"}`}>
                    {kpi.note}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
