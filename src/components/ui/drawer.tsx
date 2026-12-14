"use client";

import { useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useDialogAccessibility } from "./use-dialog";

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  side?: "left" | "right";
  title?: string;
  children: ReactNode;
  contained?: boolean;
  className?: string;
}

export function Drawer({
  open,
  onClose,
  side = "right",
  title,
  children,
  contained = true,
  className,
}: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogAccessibility(open, onClose, panelRef);

  if (!open) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex",
        side === "right" ? "justify-end" : "justify-start",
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
        aria-label={title ?? "Panel navigasi"}
        tabIndex={-1}
        className={cn(
          "relative z-10 flex h-full w-80 max-w-[85%] flex-col bg-white shadow-xl focus:outline-none",
          className,
        )}
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
          {title ? (
            <h2 className="text-base font-semibold text-ink-900">{title}</h2>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-500 hover:bg-slate-100 hover:text-ink-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}
