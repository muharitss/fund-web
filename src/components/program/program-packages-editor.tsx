"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DONATION_MAX_AMOUNT, DONATION_MIN_AMOUNT } from "@/config/donation";
import { PACKAGE_MAX_COUNT_PER_PROGRAM } from "@/lib/validations/program-package";

export interface ProgramPackageDraft {
  id?: string;
  title: string;
  description: string;
  unitLabel: string;
  unitAmount: string;
  isActive: boolean;
}

export interface ProgramPackagesEditorProps {
  items: ProgramPackageDraft[];
  onChange: (items: ProgramPackageDraft[]) => void;
  error?: string;
}

export function serializeProgramPackagesDraft(items: ProgramPackageDraft[]) {
  return items.map((item, idx) => ({
    ...(item.id ? { id: item.id } : {}),
    title: item.title.trim(),
    description: item.description.trim() || undefined,
    unitLabel: item.unitLabel.trim(),
    unitAmount: Number(item.unitAmount.replace(/\D/g, "")) || 0,
    sortOrder: idx,
    isActive: item.isActive,
  }));
}

export function ProgramPackagesEditor({
  items,
  onChange,
  error,
}: ProgramPackagesEditorProps) {
  function handleAdd() {
    if (items.length >= PACKAGE_MAX_COUNT_PER_PROGRAM) return;
    onChange([
      ...items,
      {
        title: "",
        description: "",
        unitLabel: "paket",
        unitAmount: "100000",
        isActive: true,
      },
    ]);
  }

  function handleUpdate(index: number, patch: Partial<ProgramPackageDraft>) {
    onChange(
      items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function handleRemove(index: number) {
    onChange(items.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-3 rounded-xl border border-border-subtle bg-slate-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-ink-900">
            Paket Donasi Berbasis Unit (Opsional)
          </p>
          <p className="text-xs text-ink-500">
            Misal: 1 Mushaf = Rp 100.000 atau 1 Paket Pangan = Rp 150.000.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={items.length >= PACKAGE_MAX_COUNT_PER_PROGRAM}
          onClick={handleAdd}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tambah Paket</span>
        </Button>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-ink-500">
          Belum ada paket. Donatur akan melihat pilihan nominal standar dan input bebas.
        </p>
      ) : (
        <div className="space-y-2.5">
          {items.map((pkg, idx) => (
            <div
              key={pkg.id ?? `new-${idx}`}
              className="space-y-2.5 rounded-lg border border-border-subtle bg-white p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink-700">
                  Paket #{idx + 1}
                </span>
                <div className="flex items-center gap-3">
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs text-ink-700">
                    <input
                      type="checkbox"
                      checked={pkg.isActive}
                      onChange={(e) =>
                        handleUpdate(idx, { isActive: e.target.checked })
                      }
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <span>Aktif</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    aria-label={`Hapus paket ${idx + 1}`}
                    className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-medium text-danger hover:bg-danger-soft"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>

              <Input
                label="Judul Paket"
                value={pkg.title}
                maxLength={80}
                onChange={(e) => handleUpdate(idx, { title: e.target.value })}
                placeholder="Contoh: Paket 1 Mushaf Al-Qur'an"
              />

              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Satuan Unit"
                  value={pkg.unitLabel}
                  maxLength={30}
                  onChange={(e) =>
                    handleUpdate(idx, { unitLabel: e.target.value })
                  }
                  placeholder="mushaf / paket / m²"
                />
                <Input
                  label="Nominal per Unit (Rp)"
                  type="number"
                  min={DONATION_MIN_AMOUNT}
                  max={DONATION_MAX_AMOUNT}
                  value={pkg.unitAmount}
                  onChange={(e) =>
                    handleUpdate(idx, {
                      unitAmount: e.target.value.replace(/\D/g, ""),
                    })
                  }
                  placeholder="100000"
                />
              </div>

              <Input
                label="Keterangan Singkat (Opsional)"
                value={pkg.description}
                maxLength={200}
                onChange={(e) =>
                  handleUpdate(idx, { description: e.target.value })
                }
                placeholder="Penyaluran untuk santri pelosok"
              />
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
