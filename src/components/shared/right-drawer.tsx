"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calculator,
  HeartHandshake,
  Home,
  Info,
  Mail,
  MessageCircle,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  DRAWER_NAV_ITEMS,
  isNavItemActive,
  type NavIconKey,
} from "@/config/navigation";
import { useDialogAccessibility } from "@/components/ui/use-dialog";
import { cn } from "@/lib/utils/cn";
import { PwaInstallPrompt } from "./pwa-install-prompt";

export interface RightDrawerOrgInfo {
  name: string;
  description: string;
  whatsappHref: string | null;
  emailHref: string | null;
  emailLabel: string | null;
}

export interface RightDrawerProps {
  open: boolean;
  onClose: () => void;
  orgInfo: RightDrawerOrgInfo;
}

function renderDrawerIcon(icon: NavIconKey, active: boolean) {
  const iconClass = cn("h-5 w-5 shrink-0", active ? "text-primary" : "text-ink-500");
  switch (icon) {
    case "home":
      return <Home className={iconClass} aria-hidden="true" />;
    case "heart-handshake":
      return <HeartHandshake className={iconClass} aria-hidden="true" />;
    case "info":
      return <Info className={iconClass} aria-hidden="true" />;
    case "calculator":
      return <Calculator className={iconClass} aria-hidden="true" />;
    case "search":
      return <Search className={iconClass} aria-hidden="true" />;
    case "shield-check":
      return <ShieldCheck className={iconClass} aria-hidden="true" />;
    default:
      return <Home className={iconClass} aria-hidden="true" />;
  }
}

export function RightDrawer({ open, onClose, orgInfo }: RightDrawerProps) {
  const pathname = usePathname() ?? "/";
  const prevPathnameRef = useRef(pathname);
  const panelRef = useRef<HTMLDivElement>(null);

  useDialogAccessibility(open, onClose, panelRef);

  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      if (open) onClose();
    }
  }, [pathname, open, onClose]);

  return (
    <div
      inert={!open}
      className={cn(
        "fixed inset-0 z-50 mx-auto flex max-w-[480px] justify-end overflow-clip",
        open
          ? "visible"
          : "pointer-events-none invisible transition-[visibility] duration-200 motion-reduce:transition-none",
      )}
    >
      <div
        className={cn(
          "absolute inset-0 bg-slate-900/50 transition-opacity duration-200 ease-out motion-reduce:transition-none",
          open ? "opacity-100" : "opacity-0",
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Menu navigasi"
        tabIndex={-1}
        className={cn(
          "relative z-10 flex h-full w-80 max-w-[85%] flex-col bg-white shadow-xl transition-transform duration-200 ease-out focus:outline-none motion-reduce:transition-none",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
          <span className="truncate text-base font-bold text-primary">
            {orgInfo.name}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu navigasi"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-500 hover:bg-slate-100 hover:text-ink-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 flex-col justify-between overflow-y-auto p-4">
          <nav aria-label="Menu samping">
            <ul className="space-y-1">
              {DRAWER_NAV_ITEMS.map((item) => {
                const active = isNavItemActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary-soft text-primary-hover font-semibold"
                          : "text-ink-700 hover:bg-slate-100 hover:text-ink-900",
                      )}
                    >
                      {renderDrawerIcon(item.icon, active)}
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="mt-6 space-y-3">
            <PwaInstallPrompt />
            <div className="rounded-xl border border-border-subtle bg-secondary p-4">
            <p className="text-sm font-semibold text-ink-900">{orgInfo.name}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-500">
              {orgInfo.description}
            </p>
            {(orgInfo.whatsappHref || orgInfo.emailHref) && (
              <div className="mt-3 flex flex-col gap-2 border-t border-border-subtle pt-3">
                {orgInfo.whatsappHref && (
                  <a
                    href={orgInfo.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-3 text-xs font-medium text-ink-700 ring-1 ring-border-subtle hover:bg-slate-50"
                  >
                    <MessageCircle
                      className="h-4 w-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>Hubungi via WhatsApp</span>
                  </a>
                )}
                {orgInfo.emailHref && orgInfo.emailLabel && (
                  <a
                    href={orgInfo.emailHref}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-3 text-xs font-medium text-ink-700 ring-1 ring-border-subtle hover:bg-slate-50"
                  >
                    <Mail
                      className="h-4 w-4 text-primary"
                      aria-hidden="true"
                    />
                    <span className="truncate">{orgInfo.emailLabel}</span>
                  </a>
                )}
              </div>
            )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
