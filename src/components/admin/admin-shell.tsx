"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  Calculator,
  ChevronRight,
  LayoutDashboard,
  Menu,
  Megaphone,
  ShieldCheck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface AdminShellProps {
  title?: string;
  breadcrumbs?: BreadcrumbItem[];
  userName?: string | null;
  children: ReactNode;
}

const ADMIN_LINKS = [
  { label: "Ringkasan", href: "/admin", icon: LayoutDashboard },
  {
    label: "Verifikasi Organizer",
    href: "/admin/organizer",
    icon: Building2,
  },
  {
    label: "Fundraiser",
    href: "/admin/fundraiser",
    icon: Megaphone,
  },
  {
    label: "Konfigurasi Zakat",
    href: "/admin/zakat/konfigurasi",
    icon: Calculator,
  },
];

export function AdminShell({
  title = "Dashboard Admin",
  breadcrumbs = [{ label: "Admin", href: "/admin" }],
  userName,
  children,
}: AdminShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname() ?? "/admin";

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
      <nav aria-label="Menu admin" className="flex-1 space-y-1 p-3">
        {ADMIN_LINKS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                "flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary-soft text-primary-hover"
                  : "text-ink-700 hover:bg-slate-100",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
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
              className={cn(
                "inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-700 hover:bg-slate-100 lg:hidden",
              )}
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base font-semibold text-ink-900">{title}</h1>
          </div>
          {userName && (
            <span className="truncate text-xs font-medium text-ink-500">
              {userName}
            </span>
          )}
        </header>

        <div className="border-b border-border-subtle bg-white/60 px-4 py-2 lg:px-6">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
            {breadcrumbs.map((crumb, index) => (
              <li key={crumb.label} className="flex items-center gap-1.5">
                {index > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-ink-900">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-medium text-ink-900">{crumb.label}</span>
                )}
              </li>
            ))}
          </ol>
        </div>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
