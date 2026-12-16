"use client";

import { RupiahInput } from "./rupiah-input";

export interface TradeTabProps {
  workingCapital: number;
  businessCash: number;
  receivables: number;
  shortTermDebt: number;
  haulMet: boolean;
  onChange: (
    field: "workingCapital" | "businessCash" | "receivables" | "shortTermDebt",
    value: number,
  ) => void;
  onHaulMetChange: (checked: boolean) => void;
}

export function TradeTab({
  workingCapital,
  businessCash,
  receivables,
  shortTermDebt,
  haulMet,
  onChange,
  onHaulMetChange,
}: TradeTabProps) {
  return (
    <div className="space-y-3.5">
      <RupiahInput
        label="Modal Berputar / Persediaan Barang"
        value={workingCapital}
        onChange={(v) => onChange("workingCapital", v)}
      />
      <RupiahInput
        label="Kas & Saldo Rekening Usaha"
        value={businessCash}
        onChange={(v) => onChange("businessCash", v)}
      />
      <RupiahInput
        label="Piutang Lancar Usaha"
        value={receivables}
        onChange={(v) => onChange("receivables", v)}
      />
      <RupiahInput
        label="Utang Usaha Jatuh Tempo (pengurang)"
        value={shortTermDebt}
        onChange={(v) => onChange("shortTermDebt", v)}
      />

      <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border border-border-subtle bg-slate-50 p-3 text-sm text-ink-900">
        <input
          type="checkbox"
          checked={haulMet}
          onChange={(e) => onHaulMetChange(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 rounded border-border-strong text-primary focus:ring-primary"
        />
        <span className="leading-snug">
          Saya mengonfirmasi usaha perdagangan telah berjalan minimal{" "}
          <strong>1 tahun hijriah (haul)</strong>.
        </span>
      </label>
    </div>
  );
}
