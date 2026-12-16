"use client";

import { Minus, Package, Plus } from "lucide-react";
import { PACKAGE_MAX_QUANTITY } from "@/lib/validations/program-package";
import { cn } from "@/lib/utils/cn";
import { formatRupiah } from "@/lib/utils/format";

export interface DonationPackageOption {
  id: string;
  title: string;
  description: string | null;
  unitLabel: string;
  unitAmount: number;
}

export interface PackageSelectorProps {
  packages: DonationPackageOption[];
  selectedPackageId: string | null;
  quantity: number;
  onSelectPackage: (pkgId: string | null) => void;
  onChangeQuantity: (quantity: number) => void;
}

export function PackageSelector({
  packages,
  selectedPackageId,
  quantity,
  onSelectPackage,
  onChangeQuantity,
}: PackageSelectorProps) {
  if (packages.length === 0) return null;

  const activePkg =
    packages.find((pkg) => pkg.id === selectedPackageId) ?? null;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-ink-900">
          <Package className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Pilih Paket Dampak</span>
        </p>
        {activePkg && (
          <button
            type="button"
            onClick={() => onSelectPackage(null)}
            className="min-h-9 text-xs font-medium text-ink-500 hover:text-ink-900"
          >
            Pakai nominal bebas
          </button>
        )}
      </div>

      <div className="space-y-2">
        {packages.map((pkg) => {
          const selected = pkg.id === selectedPackageId;
          return (
            <button
              key={pkg.id}
              type="button"
              onClick={() => onSelectPackage(selected ? null : pkg.id)}
              className={cn(
                "flex min-h-11 w-full items-start justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors",
                selected
                  ? "border-primary bg-primary-soft/60"
                  : "border-border-subtle bg-white hover:bg-slate-50",
              )}
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-sm font-semibold text-ink-900">
                  {pkg.title}
                </p>
                {pkg.description && (
                  <p className="line-clamp-2 text-xs text-ink-500">
                    {pkg.description}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-right text-xs font-bold text-primary">
                {formatRupiah(pkg.unitAmount)}
                <span className="block font-normal text-ink-500">
                  /{pkg.unitLabel}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {activePkg && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-900">
              Jumlah {activePkg.unitLabel}
            </p>
            <p className="text-xs text-emerald-800">
              Total: {formatRupiah(activePkg.unitAmount * quantity)}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Kurangi jumlah unit"
              disabled={quantity <= 1}
              onClick={() => onChangeQuantity(Math.max(1, quantity - 1))}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-border-subtle bg-white text-ink-900 disabled:opacity-40"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-8 text-center text-sm font-bold text-ink-900">
              {quantity}
            </span>
            <button
              type="button"
              aria-label="Tambah jumlah unit"
              disabled={quantity >= PACKAGE_MAX_QUANTITY}
              onClick={() =>
                onChangeQuantity(Math.min(PACKAGE_MAX_QUANTITY, quantity + 1))
              }
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-border-subtle bg-white text-ink-900 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
