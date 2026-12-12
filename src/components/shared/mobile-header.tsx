import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface MobileHeaderProps {
  title?: string;
  left?: ReactNode;
  center?: ReactNode;
  right?: ReactNode;
  className?: string;
}

export function MobileHeader({
  title,
  left,
  center,
  right,
  className,
}: MobileHeaderProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex min-h-14 items-center justify-between gap-2 border-b border-border-subtle bg-white/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xs",
        className,
      )}
    >
      <div className="flex min-w-11 items-center justify-start">{left}</div>
      <div className="flex min-w-0 flex-1 items-center justify-center text-center">
        {center ??
          (title && (
            <h1 className="truncate text-base font-semibold text-ink-900">
              {title}
            </h1>
          ))}
      </div>
      <div className="flex min-w-11 items-center justify-end">{right}</div>
    </header>
  );
}
