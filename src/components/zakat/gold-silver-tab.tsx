"use client";

import type { MetalType } from "@/features/zakat/calculators";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import { ZAKAT_MAX_GRAMS } from "@/config/zakat";

export interface GoldSilverTabProps {
  metalType: MetalType;
  grossGrams: number;
  wornJewelryGrams: number;
  haulMet: boolean;
  onMetalTypeChange: (metal: MetalType) => void;
  onGrossGramsChange: (grams: number) => void;
  onWornJewelryGramsChange: (grams: number) => void;
  onHaulMetChange: (checked: boolean) => void;
}

function parseGramInput(raw: string): number {
  const cleaned = raw.replace(",", ".").replace(/[^0-9.]/g, "");
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(num, ZAKAT_MAX_GRAMS);
}

export function GoldSilverTab({
  metalType,
  grossGrams,
  wornJewelryGrams,
  haulMet,
  onMetalTypeChange,
  onGrossGramsChange,
  onWornJewelryGramsChange,
  onHaulMetChange,
}: GoldSilverTabProps) {
  return (
    <div className="space-y-3.5">
      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-ink-900">
          Jenis Logam Mulia
        </span>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { value: "GOLD", label: "Emas" },
              { value: "SILVER", label: "Perak" },
            ] as const
          ).map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={metalType === item.value}
              onClick={() => onMetalTypeChange(item.value)}
              className={cn(
                "min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors",
                metalType === item.value
                  ? "border-primary bg-primary-soft text-primary-hover"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <Input
        label={`Berat Total ${metalType === "GOLD" ? "Emas" : "Perak"} (gram)`}
        type="number"
        inputMode="decimal"
        step="0.01"
        min={0}
        max={ZAKAT_MAX_GRAMS}
        value={grossGrams === 0 ? "" : String(grossGrams)}
        placeholder="0"
        onChange={(e) => onGrossGramsChange(parseGramInput(e.target.value))}
      />

      <Input
        label="Perhiasan Pemakaian Wajar (gram, opsional)"
        type="number"
        inputMode="decimal"
        step="0.01"
        min={0}
        max={ZAKAT_MAX_GRAMS}
        value={wornJewelryGrams === 0 ? "" : String(wornJewelryGrams)}
        placeholder="0"
        onChange={(e) => onWornJewelryGramsChange(parseGramInput(e.target.value))}
        hint="Dikecualikan dari perhitungan berat wajib zakat bila merupakan perhiasan pakai wajar."
      />

      <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border border-border-subtle bg-slate-50 p-3 text-sm text-ink-900">
        <input
          type="checkbox"
          checked={haulMet}
          onChange={(e) => onHaulMetChange(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 rounded border-border-strong text-primary focus:ring-primary"
        />
        <span className="leading-snug">
          Saya mengonfirmasi logam mulia telah dimiliki selama minimal{" "}
          <strong>1 tahun hijriah (haul)</strong>.
        </span>
      </label>
    </div>
  );
}
