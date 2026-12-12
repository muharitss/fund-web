"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { WithdrawalStatus } from "@prisma/client";
import { ExternalLink, Upload } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  approveWithdrawalAction,
  markWithdrawalPaidAction,
  rejectWithdrawalAction,
  type WithdrawalActionState,
} from "@/features/withdrawals/actions/withdrawal-actions";

export interface WithdrawalAdminActionsProps {
  withdrawalId: string;
  status: WithdrawalStatus;
  hasProof: boolean;
  cloudinaryEnabled: boolean;
}

const INITIAL_STATE: WithdrawalActionState = { status: "idle" };

export function WithdrawalAdminActions({
  withdrawalId,
  status,
  hasProof,
  cloudinaryEnabled,
}: WithdrawalAdminActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  const [uploadLoading, setUploadLoading] = useState(false);

  const [paidState, paidFormAction, paidPending] = useActionState(
    markWithdrawalPaidAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (paidState.status === "success") {
      router.refresh();
    }
  }, [paidState.status, router]);

  async function handleProofUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadLoading(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/admin/withdrawals/${withdrawalId}/proof`, {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { uploaded?: boolean; error?: string };
      if (!res.ok) {
        setFeedback({ ok: false, message: data.error ?? "Gagal mengunggah bukti." });
        return;
      }
      setFeedback({ ok: true, message: "Bukti transfer privat berhasil diunggah." });
      router.refresh();
    } catch {
      setFeedback({ ok: false, message: "Terjadi kesalahan saat mengunggah bukti." });
    } finally {
      setUploadLoading(false);
    }
  }

  async function handleOpenProof() {
    const res = await fetch(`/api/admin/withdrawals/${withdrawalId}/proof`);
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      setFeedback({ ok: false, message: data.error ?? "Gagal membuka bukti." });
      return;
    }
    window.open(data.url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-5">
      {status === WithdrawalStatus.PENDING && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            loading={isPending}
            onClick={() =>
              startTransition(async () => {
                const res = await approveWithdrawalAction(withdrawalId);
                setFeedback(res);
                if (res.ok) router.refresh();
              })
            }
          >
            Setujui Pencairan
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            disabled={isPending}
            onClick={() => setRejectOpen(true)}
          >
            Tolak Pencairan
          </Button>
        </div>
      )}

      {status === WithdrawalStatus.APPROVED && (
        <form
          action={paidFormAction}
          className="space-y-3 rounded-lg border border-border-subtle bg-slate-50 p-4"
        >
          <h4 className="text-sm font-bold text-ink-900">
            Catat Transfer Manual &amp; Tandai Lunas (PAID)
          </h4>
          <p className="text-xs text-ink-500">
            Pastikan transfer bank aktual sudah dilakukan sebelum menandai PAID.
            Aksi ini menulis entri <code>WITHDRAWAL_OUT</code> ke ledger secara permanen.
          </p>
          <input type="hidden" name="withdrawalId" value={withdrawalId} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Nomor Referensi Transfer"
              name="transferReference"
              placeholder="Contoh: TRF-BSI-20261212-01"
              required
            />
            <Input
              label="Waktu Transfer"
              name="paidAt"
              type="datetime-local"
              required
            />
          </div>
          {paidState.status !== "idle" && paidState.message && (
            <p
              className={
                paidState.status === "success"
                  ? "text-xs font-medium text-emerald-700"
                  : "text-xs font-medium text-danger"
              }
            >
              {paidState.message}
            </p>
          )}
          <Button type="submit" size="sm" loading={paidPending}>
            Tandai Lunas (PAID) &amp; Catat Ledger
          </Button>
        </form>
      )}

      {(status === WithdrawalStatus.APPROVED || status === WithdrawalStatus.PAID) && (
        <div className="space-y-2 border-t border-border-subtle pt-4">
          <h4 className="text-sm font-semibold text-ink-900">
            Bukti Transfer (Penyimpanan Privat)
          </h4>
          {!cloudinaryEnabled ? (
            <p className="text-xs text-ink-500">
              Unggah bukti transfer nonaktif karena kredensial Cloudinary belum
              dikonfigurasi pada environment server.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>
                  {uploadLoading
                    ? "Mengunggah..."
                    : hasProof
                      ? "Ganti Bukti Transfer"
                      : "Unggah Bukti (PDF/Gambar)"}
                </span>
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={uploadLoading}
                  onChange={handleProofUpload}
                />
              </label>

              {hasProof && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleOpenProof()}
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Buka Bukti Privat</span>
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {feedback && (
        <p
          className={
            feedback.ok
              ? "text-xs font-medium text-emerald-700"
              : "text-xs font-medium text-danger"
          }
        >
          {feedback.message}
        </p>
      )}

      <ConfirmDialog
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Tolak Pengajuan Pencairan"
        description="Organizer akan menerima alasan penolakan ini."
        confirmLabel="Tolak Pengajuan"
        confirmVariant="danger"
        requireReason
        loading={isPending}
        onConfirm={({ reason }) =>
          startTransition(async () => {
            const res = await rejectWithdrawalAction(withdrawalId, reason);
            setFeedback(res);
            if (res.ok) {
              setRejectOpen(false);
              router.refresh();
            }
          })
        }
      />
    </div>
  );
}
