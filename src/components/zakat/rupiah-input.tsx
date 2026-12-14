"use client";

import { useId } from "react";
import { ZAKAT_INPUT_MAX_AMOUNT } from "@/config/zakat";
import { cn } from "@/lib/utils/cn";

export interface RupiahInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  helperText?: string;
  error?: string;
  disabled?: boolean;
  max?: number;
}

function formatThousands(num: number): string {
  if (!num) return "";
  return num.toLocaleString("id-ID");
}

function parseDigits(raw: string, max: number): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  const parsed = Number(digits);
  if (!Number.isSafeInteger(parsed) || parsed > max) return max;
  return parsed;
}

export function RupiahInput({
  label,
  value,
  onChange,
  placeholder = "0",
  helperText,
  error,
  disabled,
  max = ZAKAT_INPUT_MAX_AMOUNT,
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
          onChange={(e) => onChange(parseDigits(e.target.value, max))}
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
