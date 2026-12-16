import { AdminSubRole, Role } from "@prisma/client";
import { hasAdminPermission, type AdminPermission } from "@/lib/auth/permissions";

export type AdminNavIconKey =
  | "overview"
  | "program"
  | "donation"
  | "zakat"
  | "zakat-config"
  | "finance-report"
  | "reconcile"
  | "users"
  | "organizer"
  | "fundraiser"
  | "withdrawal"
  | "distribution"
  | "prayer"
  | "report"
  | "article"
  | "ai"
  | "settings"
  | "audit";

export interface AdminNavItem {
  label: string;
  href: string;
  iconKey: AdminNavIconKey;
  requiredPermission?: AdminPermission;
  disabled?: boolean;
}

export interface AdminBreadcrumb {
  label: string;
  href?: string;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { label: "Overview", href: "/admin", iconKey: "overview", requiredPermission: "OVERVIEW_VIEW" },
  { label: "Program", href: "/admin/program", iconKey: "program", requiredPermission: "VERIFIER_MANAGE" },
  { label: "Donasi", href: "/admin/donasi", iconKey: "donation", requiredPermission: "FINANCE_VIEW" },
  { label: "Zakat", href: "/admin/zakat", iconKey: "zakat", requiredPermission: "FINANCE_VIEW" },
  {
    label: "Konfigurasi Zakat",
    href: "/admin/zakat/konfigurasi",
    iconKey: "zakat-config",
    requiredPermission: "FINANCE_MANAGE",
  },
  {
    label: "Laporan Keuangan",
    href: "/admin/laporan",
    iconKey: "finance-report",
    requiredPermission: "FINANCE_VIEW",
  },
  {
    label: "Rekonsiliasi Webhook",
    href: "/admin/rekonsiliasi",
    iconKey: "reconcile",
    requiredPermission: "FINANCE_VIEW",
  },
  { label: "Pengguna", href: "/admin/pengguna", iconKey: "users", requiredPermission: "USERS_MANAGE" },
  { label: "Organizer", href: "/admin/organizer", iconKey: "organizer", requiredPermission: "VERIFIER_MANAGE" },
  { label: "Fundraiser", href: "/admin/fundraiser", iconKey: "fundraiser", requiredPermission: "VERIFIER_MANAGE" },
  { label: "Pencairan", href: "/admin/pencairan", iconKey: "withdrawal", requiredPermission: "FINANCE_VIEW" },
  { label: "Penyaluran", href: "/admin/penyaluran", iconKey: "distribution", requiredPermission: "FINANCE_VIEW" },
  { label: "Moderasi Doa", href: "/admin/doa", iconKey: "prayer", requiredPermission: "MODERATOR_MANAGE" },
  { label: "Aduan Program", href: "/admin/aduan", iconKey: "report", requiredPermission: "VERIFIER_MANAGE" },
  { label: "Artikel", href: "/admin/artikel", iconKey: "article", requiredPermission: "MODERATOR_MANAGE" },
  { label: "Knowledge Base AI", href: "/admin/knowledge-base", iconKey: "ai", requiredPermission: "MODERATOR_MANAGE" },
  { label: "Pengaturan", href: "/admin/pengaturan", iconKey: "settings", requiredPermission: "SETTINGS_MANAGE" },
  { label: "Audit Log", href: "/admin/audit-log", iconKey: "audit", requiredPermission: "AUDIT_VIEW" },
];

export function getVisibleAdminNavItems(
  adminSubRole?: AdminSubRole | null,
): AdminNavItem[] {
  const actor = { role: Role.ADMIN, adminSubRole: adminSubRole ?? AdminSubRole.SUPER_ADMIN };
  return ADMIN_NAV_ITEMS.filter(
    (item) =>
      !item.requiredPermission ||
      hasAdminPermission(actor, item.requiredPermission),
  );
}

export function isAdminNavItemActive(pathname: string, href: string): boolean {
  if (href === "/admin") {
    return pathname === "/admin";
  }
  if (href === "/admin/zakat") {
    return (
      pathname === "/admin/zakat" ||
      (pathname.startsWith("/admin/zakat/") &&
        !pathname.startsWith("/admin/zakat/konfigurasi"))
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getAdminRouteMeta(pathname: string): {
  title: string;
  breadcrumbs: AdminBreadcrumb[];
} {
  if (pathname === "/admin") {
    return {
      title: "Overview Platform",
      breadcrumbs: [{ label: "Admin", href: "/admin" }, { label: "Overview" }],
    };
  }

  const matched = ADMIN_NAV_ITEMS.filter((item) => item.href !== "/admin").find(
    (item) => isAdminNavItemActive(pathname, item.href),
  );

  if (!matched) {
    return {
      title: "Dashboard Admin",
      breadcrumbs: [{ label: "Admin", href: "/admin" }],
    };
  }

  const isDetail = pathname !== matched.href;
  return {
    title: matched.label,
    breadcrumbs: isDetail
      ? [
          { label: "Admin", href: "/admin" },
          { label: matched.label, href: matched.href },
          { label: "Detail" },
        ]
      : [{ label: "Admin", href: "/admin" }, { label: matched.label }],
  };
}
