"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { shouldHideBottomNav } from "@/config/navigation";
import { cn } from "@/lib/utils/cn";
import { BottomNav } from "./bottom-nav";

export interface MobileShellProps {
  header?: ReactNode;
  bottomNav?: ReactNode;
  drawer?: ReactNode;
  hasBottomNav?: boolean;
  children: ReactNode;
  className?: string;
}

export function MobileShell({
  header,
  bottomNav,
  drawer,
  hasBottomNav = true,
  children,
  className,
}: MobileShellProps) {
  const pathname = usePathname() ?? "/";
  const showBottomNav = hasBottomNav && !shouldHideBottomNav(pathname);
  const resolvedBottomNav = showBottomNav ? (bottomNav ?? <BottomNav />) : null;

  return (
    <div className="flex min-h-dvh w-full justify-center bg-slate-100">
      <div
        className={cn(
          "relative flex min-h-dvh w-full max-w-[480px] flex-col overflow-x-hidden bg-secondary shadow-xs",
          className,
        )}
      >
        {header}
        <main
          className={cn(
            "flex flex-1 flex-col",
            resolvedBottomNav
              ? "pb-[calc(3.5rem+env(safe-area-inset-bottom))]"
              : "pb-[env(safe-area-inset-bottom)]",
          )}
        >
          {children}
        </main>
        {resolvedBottomNav && (
          <div className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[480px]">
            {resolvedBottomNav}
          </div>
        )}
        {drawer}
      </div>
    </div>
  );
}
