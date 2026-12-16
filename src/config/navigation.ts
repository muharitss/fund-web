export type NavIconKey =
  | "home"
  | "heart-handshake"
  | "newspaper"
  | "user"
  | "info"
  | "calculator"
  | "search"
  | "shield-check";

export interface NavItem {
  label: string;
  href: string;
  icon: NavIconKey;
}

/** Tepat 4 menu bottom navigation sesuai PRD & AGENTS.md. */
export const BOTTOM_NAV_ITEMS: readonly NavItem[] = [
  { label: "Beranda", href: "/", icon: "home" },
  { label: "Program", href: "/program", icon: "heart-handshake" },
  { label: "Kabar", href: "/kabar", icon: "newspaper" },
  { label: "Akun", href: "/akun", icon: "user" },
] as const;

export const DRAWER_NAV_ITEMS: readonly NavItem[] = [
  { label: "Beranda", href: "/", icon: "home" },
  { label: "Program", href: "/program", icon: "heart-handshake" },
  { label: "Zakat", href: "/zakat", icon: "calculator" },
  { label: "Transparansi Dana", href: "/transparansi", icon: "shield-check" },
  { label: "Lacak Donasi", href: "/donasi/lacak", icon: "search" },
  { label: "Tentang Kami", href: "/tentang", icon: "info" },
] as const;

const HIDDEN_BOTTOM_NAV_PREFIXES = [
  "/masuk",
  "/daftar",
  "/lupa-password",
  "/reset-password",
  "/donasi",
] as const;

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function shouldHideBottomNav(pathname: string): boolean {
  return HIDDEN_BOTTOM_NAV_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
