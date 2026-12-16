"use client";

import type { InvestmentCalculationMode } from "@/features/zakat/calculators";
import { cn } from "@/lib/utils/cn";
import { RupiahInput } from "./rupiah-input";

export interface InvestmentTabProps {
  mode: InvestmentCalculationMode;
  portfolioOrProfitValue: number;
  debtDue: number;
  haulMet: boolean;
  onModeChange: (mode: InvestmentCalculationMode) => void;
  onValueChange: (field: "portfolioOrProfitValue" | "debtDue", value: number) => void;
  onHaulMetChange: (checked: boolean) => void;
}

export function InvestmentTab({
  mode,
  portfolioOrProfitValue,
  debtDue,
  haulMet,
  onModeChange,
  onValueChange,
  onHaulMetChange,
}: InvestmentTabProps) {
  return (
    <div className="space-y-3.5">
      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-ink-900">
          Basis Perhitungan
        </span>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { value: "PORTFOLIO", label: "Nilai Portofolio" },
              { value: "DIVIDEND_PROFIT", label: "Dividen / Laba" },
            ] as const
          ).map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={mode === item.value}
              onClick={() => onModeChange(item.value)}
              className={cn(
                "min-h-11 rounded-lg border px-3 text-xs font-medium transition-colors",
                mode === item.value
                  ? "border-primary bg-primary-soft text-primary-hover"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <RupiahInput
        label={
          mode === "PORTFOLIO"
            ? "Nilai Portofolio Saham / Reksa Dana Syariah"
            : "Total Dividen / Keuntungan Bersih"
        }
        value={portfolioOrProfitValue}
        onChange={(v) => onValueChange("portfolioOrProfitValue", v)}
      />

      <RupiahInput
        label="Kewajiban / Biaya Terkait Jatuh Tempo (pengurang)"
        value={debtDue}
        onChange={(v) => onValueChange("debtDue", v)}
      />

      <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border border-border-subtle bg-slate-50 p-3 text-sm text-ink-900">
        <input
          type="checkbox"
          checked={haulMet}
          onChange={(e) => onHaulMetChange(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 rounded border-border-strong text-primary focus:ring-primary"
        />
        <span className="leading-snug">
          Saya mengonfirmasi investasi telah mencapai{" "}
          <strong>1 tahun hijriah (haul)</strong>.
        </span>
      </label>
    </div>
  );
}
