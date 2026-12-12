"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LedgerEntryType } from "@prisma/client";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  createLedgerAdjustmentAction,
  type AdjustmentActionState,
} from "@/features/ledger/actions/adjustment-actions";

export interface TransactionAdminActionsProps {
  orderId: string;
  referenceType: "DONATION" | "ZAKAT";
  referenceId: string;
}

const INITIAL_STATE: AdjustmentActionState = { status: "idle" };

export function TransactionAdminActions({
  orderId,
  referenceType,
  referenceId,
}: TransactionAdminActionsProps) {
  const router = useRouter();
  const [reconcileLoading, setReconcileLoading] = useState(false);
  const [reconcileResult, setReconcileResult] = useState<string | null>(null);
  const [reconcileError, setReconcileError] = useState<string | null>(null);

  const [state, formAction, isPending] = useActionState(
    createLedgerAdjustmentAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [state.status, router]);

  async function handleReconcile() {
    setReconcileLoading(true);
    setReconcileError(null);
    setReconcileResult(null);
    try {
      const res = await fetch("/api/admin/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = (await res.json()) as {
        status?: string;
        paymentType?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setReconcileError(data.error ?? "Gagal melakukan rekonsiliasi.");
        return;
      }
      setReconcileResult(
        `Status terbaru dari penyedia pembayaran: ${data.status ?? "-"}${
          data.paymentType ? ` (${data.paymentType})` : ""
        }`,
      );
      router.refresh();
    } catch {
      setReconcileError("Gagal menghubungi endpoint rekonsiliasi.");
    } finally {
      setReconcileLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-ink-900">
              Rekonsiliasi Midtrans
            </h4>
            <p className="text-xs text-ink-500">
              Periksa status transaksi langsung ke API Midtrans. Status PAID tidak
              dapat diubah manual dari UI.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            loading={reconcileLoading}
            onClick={handleReconcile}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Rekonsiliasi Status</span>
          </Button>
        </div>
        {reconcileResult && (
          <p className="text-xs font-medium text-emerald-700">{reconcileResult}</p>
        )}
        {reconcileError && (
          <p className="text-xs font-medium text-danger">{reconcileError}</p>
        )}
      </div>

      <form action={formAction} className="space-y-3 border-t border-border-subtle pt-4">
        <div>
          <h4 className="text-sm font-semibold text-ink-900">
            Catat Adjustment / Refund Ledger (Immutable)
          </h4>
          <p className="text-xs text-amber-800">
            Perhatian: Pencatatan refund di sistem ini hanya memperbarui buku besar
            internal dan <strong>tidak berarti dana sudah dikembalikan secara otomatis</strong>.
            Pengembalian dana nyata dilakukan melalui dashboard Midtrans.
          </p>
        </div>

        <input type="hidden" name="referenceType" value={referenceType} />
        <input type="hidden" name="referenceId" value={referenceId} />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Jenis Entri"
            name="entryType"
            defaultValue={LedgerEntryType.ADJUSTMENT}
            options={[
              { value: LedgerEntryType.ADJUSTMENT, label: "ADJUSTMENT (Koreksi)" },
              { value: LedgerEntryType.REFUND_OUT, label: "REFUND_OUT (Catat Refund)" },
            ]}
          />
          <Input
            label="Nominal (Rp)"
            name="amount"
            placeholder="Contoh: -50000 atau 50000"
            hint="Gunakan tanda minus untuk pengurangan saat ADJUSTMENT; REFUND_OUT otomatis negatif."
          />
        </div>

        <Textarea
          label="Alasan Wajib (min. 10 karakter)"
          name="reason"
          rows={2}
          placeholder="Jelaskan dasar koreksi atau nomor referensi refund Midtrans..."
        />

        <label className="flex items-center gap-2 text-xs text-ink-700">
          <input type="checkbox" name="confirmNegativeBalance" className="h-4 w-4" />
          <span>
            Konfirmasi eksplisit jika koreksi membuat saldo program/kolektif menjadi negatif
          </span>
        </label>

        {state.status !== "idle" && state.message && (
          <p
            className={
              state.status === "success"
                ? "text-xs font-medium text-emerald-700"
                : "text-xs font-medium text-danger"
            }
          >
            {state.message}
          </p>
        )}

        <Button type="submit" size="sm" loading={isPending}>
          Simpan Entri Ledger Baru
        </Button>
      </form>
    </div>
  );
}
