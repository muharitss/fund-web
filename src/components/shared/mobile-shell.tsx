import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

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
  return (
    <div className="flex min-h-dvh w-full justify-center bg-slate-100">
      <div
        className={cn(
          "relative flex min-h-dvh w-full max-w-[430px] flex-col overflow-x-hidden bg-secondary shadow-xs",
          className,
        )}
      >
        {header}
        <main
          className={cn(
            "flex-1",
            hasBottomNav
              ? "pb-[calc(4.5rem+env(safe-area-inset-bottom))]"
              : "pb-[env(safe-area-inset-bottom)]",
          )}
        >
          {children}
        </main>
        {bottomNav && (
          <div className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[430px]">
            {bottomNav}
          </div>
        )}
        {drawer}
      </div>
    </div>
  );
}
