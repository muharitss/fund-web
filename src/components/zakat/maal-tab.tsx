"use client";

import { RupiahInput } from "./rupiah-input";

export interface MaalTabProps {
  savings: number;
  goldSilver: number;
  investments: number;
  receivables: number;
  businessAssets: number;
  debtDue: number;
  haulMet: boolean;
  onChange: (
    field:
      | "savings"
      | "goldSilver"
      | "investments"
      | "receivables"
      | "businessAssets"
      | "debtDue",
    value: number,
  ) => void;
  onHaulMetChange: (checked: boolean) => void;
}

export function MaalTab({
  savings,
  goldSilver,
  investments,
  receivables,
  businessAssets,
  debtDue,
  haulMet,
  onChange,
  onHaulMetChange,
}: MaalTabProps) {
  return (
    <div className="space-y-3.5">
      <RupiahInput
        label="Tabungan / Deposito"
        value={savings}
        onChange={(v) => onChange("savings", v)}
      />
      <RupiahInput
        label="Nilai Emas / Perak"
        value={goldSilver}
        onChange={(v) => onChange("goldSilver", v)}
      />
      <RupiahInput
        label="Investasi / Saham / Reksa Dana"
        value={investments}
        onChange={(v) => onChange("investments", v)}
      />
      <RupiahInput
        label="Piutang Lancar"
        value={receivables}
        onChange={(v) => onChange("receivables", v)}
      />
      <RupiahInput
        label="Aset Usaha / Dagangan"
        value={businessAssets}
        onChange={(v) => onChange("businessAssets", v)}
      />
      <RupiahInput
        label="Utang Jatuh Tempo (pengurang)"
        value={debtDue}
        onChange={(v) => onChange("debtDue", v)}
      />

      <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border border-border-subtle bg-slate-50 p-3 text-sm text-ink-900">
        <input
          type="checkbox"
          checked={haulMet}
          onChange={(e) => onHaulMetChange(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 rounded border-border-strong text-primary focus:ring-primary"
        />
        <span className="leading-snug">
          Saya mengonfirmasi harta di atas telah dimiliki selama minimal{" "}
          <strong>1 tahun hijriah (haul)</strong>.
        </span>
      </label>
    </div>
  );
}
