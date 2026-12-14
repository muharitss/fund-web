"use client";

import type { IncomePeriod } from "@/features/zakat/calculators";
import { cn } from "@/lib/utils/cn";
import { RupiahInput } from "./rupiah-input";

export interface IncomeTabProps {
  period: IncomePeriod;
  monthlyIncome: number;
  otherMonthlyIncome: number;
  monthlyDebt: number;
  onPeriodChange: (period: IncomePeriod) => void;
  onMonthlyIncomeChange: (value: number) => void;
  onOtherMonthlyIncomeChange: (value: number) => void;
  onMonthlyDebtChange: (value: number) => void;
}

export function IncomeTab({
  period,
  monthlyIncome,
  otherMonthlyIncome,
  monthlyDebt,
  onPeriodChange,
  onMonthlyIncomeChange,
  onOtherMonthlyIncomeChange,
  onMonthlyDebtChange,
}: IncomeTabProps) {
  const isYearly = period === "YEARLY";
  const periodUnit = isYearly ? "per Tahun" : "per Bulan";

  return (
    <div className="space-y-3.5">
      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-ink-900">
          Periode Perhitungan
        </span>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: "MONTHLY", label: "Per Bulan" },
              { id: "YEARLY", label: "Per Tahun" },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={period === option.id}
              onClick={() => onPeriodChange(option.id)}
              className={cn(
                "min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors",
                period === option.id
                  ? "border-primary bg-primary-soft text-primary-hover"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <RupiahInput
        label={`Penghasilan / Gaji ${periodUnit}`}
        value={monthlyIncome}
        onChange={onMonthlyIncomeChange}
      />
      <RupiahInput
        label={`Penghasilan Lain ${periodUnit} (opsional)`}
        value={otherMonthlyIncome}
        onChange={onOtherMonthlyIncomeChange}
        helperText={
          isYearly
            ? "Bonus, THR, tunjangan, atau usaha sampingan dalam setahun."
            : "Bonus, tunjangan tetap, atau usaha sampingan rata-rata bulanan."
        }
      />
      <RupiahInput
        label={`Cicilan / Utang Jatuh Tempo ${periodUnit} (opsional)`}
        value={monthlyDebt}
        onChange={onMonthlyDebtChange}
      />
    </div>
  );
}
