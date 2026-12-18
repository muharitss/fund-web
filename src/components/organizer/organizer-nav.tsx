"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";

export interface OrganizerNavProps {
  canViewFinance: boolean;
  canViewTeam: boolean;
  isOwner: boolean;
}

export function OrganizerNav({
  canViewFinance,
  canViewTeam,
  isOwner,
}: OrganizerNavProps) {
  const pathname = usePathname() ?? "/organizer";

  const items = [
    {
      href: "/organizer",
      label: "Ringkasan",
      active: pathname === "/organizer",
    },
    {
      href: "/organizer/program",
      label: "Program",
      active:
        pathname === "/organizer/program" ||
        pathname.startsWith("/organizer/program/"),
    },
    ...(canViewFinance
      ? [
          {
            href: "/organizer/pencairan",
            label: "Pencairan",
            active:
              pathname === "/organizer/pencairan" ||
              pathname.startsWith("/organizer/pencairan/"),
          },
        ]
      : []),
    ...(canViewTeam
      ? [
          {
            href: "/organizer/tim",
            label: "Tim",
            active:
              pathname === "/organizer/tim" ||
              pathname.startsWith("/organizer/tim/"),
          },
        ]
      : []),
    ...(isOwner
      ? [
          {
            href: "/organizer/profil",
            label: "Profil",
            active:
              pathname === "/organizer/profil" ||
              pathname === "/organizer/daftar",
          },
        ]
      : []),
  ];

  return (
    <nav
      aria-label="Navigasi organizer"
      className="flex flex-wrap items-center gap-1 border-b border-border-subtle px-4 py-2 text-xs font-semibold"
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "inline-flex min-h-9 items-center rounded-lg px-2.5 transition-colors",
            item.active
              ? "bg-primary-soft text-primary-hover"
              : "text-ink-700 hover:bg-slate-100",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
