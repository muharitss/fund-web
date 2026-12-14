"use client";

import { useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useDialogAccessibility } from "./use-dialog";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  contained?: boolean;
  className?: string;
}

export function BottomSheet({
  open,
  onClose,
  title,
  children,
  contained = true,
  className,
}: BottomSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogAccessibility(open, onClose, panelRef);

  if (!open) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-end justify-center",
        contained && "mx-auto max-w-[480px]",
      )}
    >
      <div
        className="absolute inset-0 bg-slate-900/50"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title ?? "Lembar bawah"}
        tabIndex={-1}
        className={cn(
          "relative z-10 max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl focus:outline-none",
          className,
        )}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300" />
        <div className="mb-3 flex items-center justify-between gap-2">
          {title ? (
            <h2 className="text-base font-semibold text-ink-900">{title}</h2>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup lembar bawah"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-500 hover:bg-slate-100 hover:text-ink-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
