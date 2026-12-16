"use client";

import type {
  AgricultureInputMode,
  AgricultureIrrigationType,
} from "@/features/zakat/calculators";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import { ZAKAT_MAX_HARVEST_KG } from "@/config/zakat";
import { RupiahInput } from "./rupiah-input";

export interface AgricultureTabProps {
  inputMode: AgricultureInputMode;
  harvestKg: number;
  harvestValueRupiah: number;
  irrigationType: AgricultureIrrigationType;
  onInputModeChange: (mode: AgricultureInputMode) => void;
  onHarvestKgChange: (kg: number) => void;
  onHarvestValueRupiahChange: (value: number) => void;
  onIrrigationTypeChange: (irrigation: AgricultureIrrigationType) => void;
}

export function AgricultureTab({
  inputMode,
  harvestKg,
  harvestValueRupiah,
  irrigationType,
  onInputModeChange,
  onHarvestKgChange,
  onHarvestValueRupiahChange,
  onIrrigationTypeChange,
}: AgricultureTabProps) {
  return (
    <div className="space-y-3.5">
      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-ink-900">
          Satuan Hasil Panen
        </span>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { value: "KG", label: "Berat (kg)" },
              { value: "RUPIAH", label: "Nilai Rupiah" },
            ] as const
          ).map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={inputMode === item.value}
              onClick={() => onInputModeChange(item.value)}
              className={cn(
                "min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors",
                inputMode === item.value
                  ? "border-primary bg-primary-soft text-primary-hover"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {inputMode === "KG" ? (
        <Input
          label="Hasil Panen Bersih (kg)"
          type="number"
          inputMode="decimal"
          step="0.1"
          min={0}
          max={ZAKAT_MAX_HARVEST_KG}
          value={harvestKg === 0 ? "" : String(harvestKg)}
          placeholder="Contoh: 1000"
          onChange={(e) => {
            const parsed = Number(e.target.value);
            onHarvestKgChange(
              Number.isFinite(parsed) && parsed > 0
                ? Math.min(parsed, ZAKAT_MAX_HARVEST_KG)
                : 0,
            );
          }}
        />
      ) : (
        <RupiahInput
          label="Nilai Hasil Panen Bersih (Rp)"
          value={harvestValueRupiah}
          onChange={onHarvestValueRupiahChange}
        />
      )}

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-ink-900">
          Jenis Pengairan
        </span>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { value: "RAIN_FED", label: "Alami / Hujan (10%)" },
              { value: "IRRIGATED", label: "Irigasi Berbiaya (5%)" },
            ] as const
          ).map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={irrigationType === item.value}
              onClick={() => onIrrigationTypeChange(item.value)}
              className={cn(
                "min-h-11 rounded-lg border px-2 text-xs font-medium transition-colors",
                irrigationType === item.value
                  ? "border-primary bg-primary-soft text-primary-hover"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
