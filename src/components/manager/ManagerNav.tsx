"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  FileCheck2,
  FileSpreadsheet,
  ArrowLeft,
  LogOut,
  ShieldAlert,
  Settings,
  Eye,
} from "lucide-react";
import { ThemeToggle } from "@/components/common/ThemeToggle";

interface ManagerNavProps {
  slug: string;
  companyName: string;
  logoUrl?: string;
  userName: string;
  userEmail: string;
  userRole?: string;
  pendingDocsCount?: number;
  atRiskCount?: number;
}

export default function ManagerNav({
  slug,
  companyName,
  logoUrl,
  userName,
  userEmail,
  userRole = "MANAGER",
  pendingDocsCount = 0,
  atRiskCount = 0,
}: ManagerNavProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (e) {
      console.error("Sign out failed", e);
    }
    router.push(`/c/${slug}/login`);
    router.refresh();
  };

  const navItems = [
    {
      name: "Overview",
      href: `/c/${slug}/manager`,
      icon: LayoutDashboard,
      exact: true,
    },
    {
      name: "Candidates",
      href: `/c/${slug}/manager/candidates`,
      icon: Users,
      badge: atRiskCount > 0 ? `${atRiskCount} at-risk` : undefined,
      badgeColor: "bg-red-100 text-red-800 border-red-200",
    },
    {
      name: "Document Review",
      href: `/c/${slug}/manager/documents`,
      icon: FileCheck2,
      badge: pendingDocsCount > 0 ? `${pendingDocsCount} pending` : undefined,
      badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
    },
    {
      name: "Reports & Exports",
      href: `/c/${slug}/manager/reports`,
      icon: FileSpreadsheet,
    },
    ...(userRole === "ADMIN" || userRole === "SUPER_ADMIN"
      ? [
          {
            name: "Admin Settings",
            href: `/c/${slug}/admin/settings`,
            icon: Settings,
          },
        ]
      : []),
    {
      name: "Preview Portal",
      href: `/c/${slug}/dashboard`,
      icon: Eye,
    },
  ];

  return (
    <header className="bg-surface border-b border-border sticky top-0 z-30 shadow-xs">
      {/* Top tier brand & profile bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Brand info */}
          <div className="flex items-center gap-4">
            <Link href={`/c/${slug}/manager`} className="flex items-center gap-3 group">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={companyName}
                  className="h-8 max-w-[140px] object-contain"
                />
              ) : (
                <div
                  className="w-9 h-9 rounded-md flex items-center justify-center text-lg font-bold shadow-xs bg-brand text-brand-fg"
                >
                  {companyName.charAt(0)}
                </div>
              )}
              <div className="flex flex-col">
                <span className="text-lg text-ink font-bold tracking-tight leading-tight group-hover:text-brand transition-colors">
                  {companyName}
                </span>
                <span className="text-[11px] uppercase tracking-wider text-ink-muted font-medium">
                  Operations &amp; Manager Dashboard
                </span>
              </div>
            </Link>
          </div>

          {/* User profile & actions */}
          <div className="flex items-center gap-3">
            <ThemeToggle />

            <div className="hidden sm:flex flex-col text-right">
              <div className="flex items-center justify-end gap-1.5">
                <span className="text-xs font-semibold text-ink">{userName}</span>
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-surface-subtle text-primary border border-primary/20 uppercase">
                  {userRole}
                </span>
              </div>
              <span className="text-[11px] text-ink-muted">{userEmail}</span>
            </div>

            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-subtle border border-border rounded-md transition-colors cursor-pointer"
              title="Sign out of manager operations"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Secondary Navigation Tabs */}
        <nav className="flex space-x-1 sm:space-x-4 -mb-px overflow-x-auto py-1">
          {navItems.map((item) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);

            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                  isActive
                    ? "border-primary text-primary font-bold dark:text-white dark:border-primary"
                    : "border-transparent text-ink-muted hover:text-ink hover:border-border"
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? "text-primary dark:text-white" : "text-ink-faint"}`} />
                <span>{item.name}</span>
                {item.badge && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold border ${item.badgeColor}`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
