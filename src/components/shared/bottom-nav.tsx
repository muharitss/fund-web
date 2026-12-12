"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartHandshake, Home, Newspaper, User } from "lucide-react";
import {
  BOTTOM_NAV_ITEMS,
  isNavItemActive,
  shouldHideBottomNav,
  type NavIconKey,
} from "@/config/navigation";
import { cn } from "@/lib/utils/cn";

function renderNavIcon(icon: NavIconKey, active: boolean) {
  const iconClass = cn("h-5 w-5", active ? "text-primary" : "text-ink-500");
  switch (icon) {
    case "home":
      return <Home className={iconClass} aria-hidden="true" />;
    case "heart-handshake":
      return <HeartHandshake className={iconClass} aria-hidden="true" />;
    case "newspaper":
      return <Newspaper className={iconClass} aria-hidden="true" />;
    case "user":
      return <User className={iconClass} aria-hidden="true" />;
    default:
      return <Home className={iconClass} aria-hidden="true" />;
  }
}

export function BottomNav() {
  const pathname = usePathname() ?? "/";

  if (shouldHideBottomNav(pathname)) {
    return null;
  }

  return (
    <nav
      aria-label="Navigasi utama"
      className="border-t border-border-subtle bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xs"
    >
      <ul className="grid grid-cols-4">
        {BOTTOM_NAV_ITEMS.map((item) => {
          const active = isNavItemActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors",
                  active
                    ? "text-primary font-semibold"
                    : "text-ink-500 hover:text-ink-900",
                )}
              >
                {renderNavIcon(item.icon, active)}
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
