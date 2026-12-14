"use client";

import { useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useDialogAccessibility } from "./use-dialog";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  contained?: boolean;
  className?: string;
}

export function Modal({
  open,
  onClose,
  title,
  children,
  contained = true,
  className,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogAccessibility(open, onClose, panelRef);

  if (!open) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center p-4",
        contained && "mx-auto max-w-[480px]",
      )}
    >
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title ?? "Dialog"}
        tabIndex={-1}
        className={cn(
          "relative z-10 w-full max-w-md rounded-xl bg-white p-5 shadow-xl focus:outline-none",
          className,
        )}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          {title ? (
            <h2 className="text-base font-semibold text-ink-900">{title}</h2>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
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
