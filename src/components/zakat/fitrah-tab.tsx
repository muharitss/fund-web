"use client";

import { useState } from "react";
import type { FitrahPaymentMode } from "@/features/zakat/calculators";
import { formatDecimalId } from "@/features/zakat/calculators/decimal-math";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import { ZAKAT_MAX_PERSON_COUNT } from "@/config/zakat";

export interface FitrahTabProps {
  personCount: number;
  paymentMode: FitrahPaymentMode;
  riceKgPerPerson: string | null;
  hijriYear: number | null;
  onPersonCountChange: (value: number) => void;
  onPaymentModeChange: (mode: FitrahPaymentMode) => void;
}

export function FitrahTab({
  personCount,
  paymentMode,
  riceKgPerPerson,
  hijriYear,
  onPersonCountChange,
  onPaymentModeChange,
}: FitrahTabProps) {
  const [draft, setDraft] = useState(String(personCount));
  const riceKgDisplay = riceKgPerPerson
    ? formatDecimalId(riceKgPerPerson)
    : null;

  return (
    <div className="space-y-3.5">
      <Input
        label={`Jumlah Jiwa${hijriYear ? ` (${hijriYear} H)` : ""}`}
        type="text"
        inputMode="numeric"
        value={draft}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "");
          if (digits === "") {
            setDraft("");
            return;
          }
          const parsed = Number(digits);
          if (parsed === 0) {
            setDraft("");
            return;
          }
          const clamped = Math.min(parsed, ZAKAT_MAX_PERSON_COUNT);
          setDraft(String(clamped));
          onPersonCountChange(clamped);
        }}
        onBlur={() => {
          if (draft === "" || Number(draft) < 1) {
            setDraft("1");
            onPersonCountChange(1);
          }
        }}
        hint="Termasuk diri sendiri dan tanggungan keluarga."
      />

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-ink-900">
          Jenis Penunaian
        </span>
        <div
          className={cn(
            "grid gap-2",
            riceKgDisplay ? "grid-cols-2" : "grid-cols-1",
          )}
        >
          <button
            type="button"
            aria-pressed={paymentMode === "MONEY"}
            onClick={() => onPaymentModeChange("MONEY")}
            className={cn(
              "min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors",
              paymentMode === "MONEY"
                ? "border-primary bg-primary-soft text-primary-hover"
                : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
            )}
          >
            Uang
          </button>
          {riceKgDisplay && (
            <button
              type="button"
              aria-pressed={paymentMode === "RICE"}
              onClick={() => onPaymentModeChange("RICE")}
              className={cn(
                "min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors",
                paymentMode === "RICE"
                  ? "border-primary bg-primary-soft text-primary-hover"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              Setara Beras ({riceKgDisplay} kg)
            </button>
          )}
        </div>
        {paymentMode === "RICE" && riceKgDisplay && (
          <p className="text-xs text-ink-500">
            Pembayaran online ditunaikan dalam bentuk uang senilai ketetapan
            lembaga ({riceKgDisplay} kg/jiwa).
          </p>
        )}
      </div>
    </div>
  );
}
