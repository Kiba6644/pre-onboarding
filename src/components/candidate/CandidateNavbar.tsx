"use client";

import React from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { LogOut, BookOpen, Award, User } from "lucide-react";
import { ThemeToggle } from "@/components/common/ThemeToggle";

export interface CandidateNavbarProps {
  slug: string;
  companyName: string;
  branding: {
    logoUrl?: string;
    primaryColor: string;
    accentColor: string;
  };
  userName: string;
  jobTrackName?: string | null;
  tokens: {
    primary: string;
    primaryFg: string;
    primaryLight: string;
    accent: string;
    bg: string;
  };
}

export function CandidateNavbar({
  slug,
  companyName,
  branding,
  userName,
  jobTrackName,
  tokens,
}: CandidateNavbarProps) {
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push(`/c/${slug}/login`);
    } catch {
      router.push(`/c/${slug}/login`);
    }
  };

  return (
    <header className="border-b border-border bg-surface sticky top-0 z-30 transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand & Track Info */}
        <div className="flex items-center gap-4">
          <Link href={`/c/${slug}/dashboard`} className="flex items-center gap-3">
            {branding.logoUrl ? (
              <img
                src={branding.logoUrl}
                alt={companyName}
                className="h-8 max-w-[140px] object-contain"
              />
            ) : (
              <div
                className="w-8 h-8 rounded flex items-center justify-center text-base font-bold shadow-2xs"
                style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
              >
                {companyName.charAt(0)}
              </div>
            )}
            <div className="hidden sm:block">
              <span className="text-sm font-bold tracking-tight text-ink block leading-none">
                {companyName}
              </span>
              <span className="text-[10px] font-mono text-ink-muted leading-tight">
                Pre-Onboarding Portal
              </span>
            </div>
          </Link>

          {jobTrackName && (
            <div className="hidden md:flex items-center gap-1.5 pl-4 border-l border-border text-xs font-mono text-ink-muted">
              <span>Track:</span>
              <span className="font-semibold text-ink px-2 py-0.5 rounded bg-surface-subtle border border-border-subtle">
                {jobTrackName}
              </span>
            </div>
          )}
        </div>

        {/* Navigation links & User actions */}
        <div className="flex items-center gap-2 sm:gap-4">
          <nav className="flex items-center gap-1 sm:gap-2 text-xs font-medium">
            <Link
              href={`/c/${slug}/dashboard`}
              className={`px-3 py-1.5 rounded transition-colors flex items-center gap-1.5 ${
                pathname === `/c/${slug}/dashboard`
                  ? "bg-surface-subtle font-semibold text-ink"
                  : "text-ink-muted hover:text-ink hover:bg-surface-subtle"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Training</span>
            </Link>
            <Link
              href={`/c/${slug}/assessment`}
              className={`px-3 py-1.5 rounded transition-colors flex items-center gap-1.5 ${
                pathname.startsWith(`/c/${slug}/assessment`)
                  ? "bg-surface-subtle font-semibold text-ink"
                  : "text-ink-muted hover:text-ink hover:bg-surface-subtle"
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Assessment</span>
            </Link>
            <Link
              href={`/c/${slug}/profile`}
              className={`px-3 py-1.5 rounded transition-colors flex items-center gap-1.5 ${
                pathname.startsWith(`/c/${slug}/profile`)
                  ? "bg-surface-subtle font-semibold text-ink"
                  : "text-ink-muted hover:text-ink hover:bg-surface-subtle"
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Profile & Journey</span>
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 pl-3 border-l border-border">
            {/* Dark Mode Toggle */}
            <ThemeToggle />

            <div className="text-right hidden lg:block">
              <span className="text-xs font-semibold text-ink block leading-tight">
                {userName}
              </span>
              <span className="text-[10px] font-mono text-ink-muted">Candidate</span>
            </div>

            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-1.5 text-ink-muted hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 rounded transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
