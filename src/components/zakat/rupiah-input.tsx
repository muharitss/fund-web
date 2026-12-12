"use client";

import { useId } from "react";
import { cn } from "@/lib/utils/cn";

export interface RupiahInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  helperText?: string;
  error?: string;
  disabled?: boolean;
}

function formatThousands(num: number): string {
  if (!num) return "";
  return num.toLocaleString("id-ID");
}

function parseDigits(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  const parsed = Number(digits);
  return Number.isSafeInteger(parsed) ? parsed : 0;
}

export function RupiahInput({
  label,
  value,
  onChange,
  placeholder = "0",
  helperText,
  error,
  disabled,
}: RupiahInputProps) {
  const id = useId();

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink-900">
        {label}
      </label>
      <div
        className={cn(
          "flex h-11 items-center rounded-lg border bg-white px-3 text-sm transition-colors focus-within:ring-2",
          error
            ? "border-red-500 focus-within:border-red-500 focus-within:ring-red-200"
            : "border-border-strong focus-within:border-primary focus-within:ring-primary/20",
          disabled && "bg-slate-100 text-ink-500",
        )}
      >
        <span className="mr-2 text-xs font-semibold text-ink-500">Rp</span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={formatThousands(value)}
          onChange={(e) => onChange(parseDigits(e.target.value))}
          placeholder={placeholder}
          disabled={disabled}
          className="h-full w-full bg-transparent text-ink-900 placeholder:text-ink-500 focus:outline-none"
        />
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      {!error && helperText && (
        <p className="text-xs text-ink-500">{helperText}</p>
      )}
    </div>
  );
}
