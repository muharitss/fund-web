export type AdminNavIconKey =
  | "overview"
  | "program"
  | "donation"
  | "zakat"
  | "zakat-config"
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
  disabled?: boolean;
}

export interface AdminBreadcrumb {
  label: string;
  href?: string;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { label: "Overview", href: "/admin", iconKey: "overview" },
  { label: "Program", href: "/admin/program", iconKey: "program" },
  { label: "Donasi", href: "/admin/donasi", iconKey: "donation" },
  { label: "Zakat", href: "/admin/zakat", iconKey: "zakat" },
  {
    label: "Konfigurasi Zakat",
    href: "/admin/zakat/konfigurasi",
    iconKey: "zakat-config",
  },
  { label: "Pengguna", href: "/admin/pengguna", iconKey: "users" },
  { label: "Organizer", href: "/admin/organizer", iconKey: "organizer" },
  { label: "Fundraiser", href: "/admin/fundraiser", iconKey: "fundraiser" },
  { label: "Pencairan", href: "/admin/pencairan", iconKey: "withdrawal" },
  { label: "Penyaluran", href: "/admin/penyaluran", iconKey: "distribution" },
  { label: "Moderasi Doa", href: "/admin/doa", iconKey: "prayer" },
  { label: "Aduan Program", href: "/admin/aduan", iconKey: "report" },
  { label: "Artikel", href: "/admin/artikel", iconKey: "article" },
  { label: "Knowledge Base AI", href: "/admin/knowledge-base", iconKey: "ai" },
  { label: "Pengaturan", href: "/admin/pengaturan", iconKey: "settings" },
  { label: "Audit Log", href: "/admin/audit-log", iconKey: "audit" },
];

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
