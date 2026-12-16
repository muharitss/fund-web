"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AdminSubRole } from "@prisma/client";
import {
  ArrowLeftRight,
  BarChart3,
  BookOpenText,
  Building2,
  Calculator,
  FileText,
  Flag,
  FolderKanban,
  HeartHandshake,
  History,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareHeart,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  getAdminRouteMeta,
  getVisibleAdminNavItems,
  isAdminNavItemActive,
  type AdminBreadcrumb,
  type AdminNavIconKey,
} from "@/config/admin-navigation";
import { logoutAction } from "@/features/auth/actions/auth-actions";
import { ADMIN_SUB_ROLE_LABELS } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils/cn";
import { Breadcrumbs } from "./breadcrumbs";

export type { AdminBreadcrumb as BreadcrumbItem };

export interface AdminShellProps {
  title?: string;
  breadcrumbs?: AdminBreadcrumb[];
  userName?: string | null;
  adminSubRole?: AdminSubRole | null;
  children: ReactNode;
}

function renderAdminIcon(iconKey: AdminNavIconKey) {
  const cls = "h-4 w-4 shrink-0";
  switch (iconKey) {
    case "overview":
      return <LayoutDashboard className={cls} aria-hidden="true" />;
    case "program":
      return <FolderKanban className={cls} aria-hidden="true" />;
    case "donation":
      return <HeartHandshake className={cls} aria-hidden="true" />;
    case "zakat":
      return <ArrowLeftRight className={cls} aria-hidden="true" />;
    case "zakat-config":
      return <Calculator className={cls} aria-hidden="true" />;
    case "finance-report":
      return <BarChart3 className={cls} aria-hidden="true" />;
    case "reconcile":
      return <ShieldAlert className={cls} aria-hidden="true" />;
    case "users":
      return <Users className={cls} aria-hidden="true" />;
    case "organizer":
      return <Building2 className={cls} aria-hidden="true" />;
    case "fundraiser":
      return <Megaphone className={cls} aria-hidden="true" />;
    case "withdrawal":
      return <Wallet className={cls} aria-hidden="true" />;
    case "distribution":
      return <FileText className={cls} aria-hidden="true" />;
    case "prayer":
      return <MessageSquareHeart className={cls} aria-hidden="true" />;
    case "report":
      return <Flag className={cls} aria-hidden="true" />;
    case "article":
      return <FileText className={cls} aria-hidden="true" />;
    case "ai":
      return <BookOpenText className={cls} aria-hidden="true" />;
    case "settings":
      return <Settings className={cls} aria-hidden="true" />;
    case "audit":
      return <History className={cls} aria-hidden="true" />;
  }
}

export function AdminShell({
  title,
  breadcrumbs,
  userName,
  adminSubRole,
  children,
}: AdminShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname() ?? "/admin";
  const routeMeta = getAdminRouteMeta(pathname);
  const resolvedTitle = title ?? routeMeta.title;
  const resolvedBreadcrumbs = breadcrumbs ?? routeMeta.breadcrumbs;
  const visibleNavItems = getVisibleAdminNavItems(adminSubRole);
  const subRoleLabel = ADMIN_SUB_ROLE_LABELS[adminSubRole ?? AdminSubRole.SUPER_ADMIN];

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between border-b border-border-subtle px-4">
        <Link
          href="/admin"
          className="flex items-center gap-2 font-semibold text-ink-900"
        >
          <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
          <span>Fund &amp; Zakat</span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Tutup menu admin"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-500 hover:bg-slate-100 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav aria-label="Menu admin" className="flex-1 space-y-1 overflow-y-auto p-3">
        {visibleNavItems.map((item) => {
          if (item.disabled) {
            return (
              <span
                key={item.href}
                aria-disabled="true"
                className="flex min-h-10 cursor-not-allowed items-center justify-between gap-2 rounded-lg px-3 text-sm font-medium text-ink-500/70"
              >
                <span className="flex items-center gap-2.5">
                  {renderAdminIcon(item.iconKey)}
                  <span>{item.label}</span>
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-ink-500">
                  Segera
                </span>
              </span>
            );
          }

          const isActive = isAdminNavItemActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary-soft text-primary-hover font-semibold"
                  : "text-ink-700 hover:bg-slate-100",
              )}
            >
              {renderAdminIcon(item.iconKey)}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border-subtle p-3">
        <Link
          href="/"
          className="flex min-h-10 items-center justify-center rounded-lg border border-border-subtle px-3 text-xs font-medium text-ink-700 hover:bg-slate-50"
        >
          Lihat Situs Publik
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-slate-50 text-ink-900">
      <aside className="hidden w-64 shrink-0 border-r border-border-subtle bg-white lg:block">
        {sidebarContent}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-border-subtle bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu admin"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-700 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base font-semibold text-ink-900">
              {resolvedTitle}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-ink-700 md:inline">
              {subRoleLabel}
            </span>
            {userName && (
              <span className="hidden truncate text-xs font-medium text-ink-500 sm:inline">
                {userName}
              </span>
            )}
            <form action={logoutAction}>
              <button
                type="submit"
                aria-label="Keluar dari akun"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 transition-colors hover:bg-slate-50 hover:text-danger"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </form>
          </div>
        </header>

        <div className="border-b border-border-subtle bg-white/60 px-4 py-2 lg:px-6">
          <Breadcrumbs items={resolvedBreadcrumbs} />
        </div>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
