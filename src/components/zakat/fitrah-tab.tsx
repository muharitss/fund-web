"use client";

import type { FitrahPaymentMode } from "@/features/zakat/calculators";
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
  return (
    <div className="space-y-3.5">
      <Input
        label={`Jumlah Jiwa${hijriYear ? ` (${hijriYear} H)` : ""}`}
        type="number"
        min={1}
        max={ZAKAT_MAX_PERSON_COUNT}
        value={personCount}
        onChange={(e) => {
          const parsed = Math.floor(Number(e.target.value));
          onPersonCountChange(
            Number.isFinite(parsed) && parsed >= 1
              ? Math.min(parsed, ZAKAT_MAX_PERSON_COUNT)
              : 1,
          );
        }}
        hint="Termasuk diri sendiri dan tanggungan keluarga."
      />

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-ink-900">
          Jenis Penunaian
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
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
          {riceKgPerPerson && (
            <button
              type="button"
              onClick={() => onPaymentModeChange("RICE")}
              className={cn(
                "min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors",
                paymentMode === "RICE"
                  ? "border-primary bg-primary-soft text-primary-hover"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              Setara Beras ({riceKgPerPerson} kg)
            </button>
          )}
        </div>
        {paymentMode === "RICE" && riceKgPerPerson && (
          <p className="text-xs text-ink-500">
            Pembayaran online ditunaikan dalam bentuk uang senilai ketetapan
            lembaga ({riceKgPerPerson} kg/jiwa).
          </p>
        )}
      </div>
    </div>
  );
}
