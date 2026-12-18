"use client";

import { useActionState, useState, useTransition } from "react";
import { WithdrawalStatus } from "@prisma/client";
import { ExternalLink, Info } from "lucide-react";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  cancelWithdrawalAction,
  requestWithdrawalAction,
  type WithdrawalActionState,
} from "@/features/withdrawals/actions/withdrawal-actions";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export interface OrganizerWithdrawalProgram {
  id: string;
  title: string;
  availableBalance: string;
  netDonationLedger: string;
  reservedWithdrawals: string;
}

export interface OrganizerWithdrawalItem {
  id: string;
  programId: string;
  amount: string;
  purpose: string;
  bankName: string;
  maskedAccountNumber: string;
  accountHolder: string;
  status: WithdrawalStatus;
  rejectionReason: string | null;
  transferReference: string | null;
  hasProof: boolean;
  paidAt: Date | null;
  createdAt: Date;
  program: { title: string };
}

const INITIAL_STATE: WithdrawalActionState = { status: "idle" };

const EMPTY_FORM = {
  amount: "",
  purpose: "",
  bankName: "",
  accountNumber: "",
  accountHolder: "",
};

export function WithdrawalRequestView({
  programs,
  withdrawals,
  readOnly = false,
}: {
  programs: OrganizerWithdrawalProgram[];
  withdrawals: OrganizerWithdrawalItem[];
  readOnly?: boolean;
}) {
  const { showToast } = useToast();
  const [selectedProgramId, setSelectedProgramId] = useState(
    programs[0]?.id ?? "",
  );
  const [form, setForm] = useState(EMPTY_FORM);
  const [state, formAction, isPending] = useActionState(
    requestWithdrawalAction,
    INITIAL_STATE,
  );
  const [cancelPending, startCancel] = useTransition();

  useActionFeedback(state, {
    onSuccess: () => setForm(EMPTY_FORM),
  });

  const activeProgram = programs.find((p) => p.id === selectedProgramId);

  async function handleOpenProof(withdrawalId: string) {
    try {
      const res = await fetch(`/api/admin/withdrawals/${withdrawalId}/proof`);
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        showToast({
          message: data.error ?? "Gagal membuka bukti transfer.",
          variant: "error",
        });
        return;
      }
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      showToast({
        message: "Gagal mengambil bukti transfer.",
        variant: "error",
      });
    }
  }

  return (
    <div className="space-y-4">
      <Card className="border-emerald-200 bg-emerald-50/50 p-3.5">
        <div className="flex items-start gap-2 text-xs text-emerald-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Saldo tersedia dihitung dari <strong>saldo pencatatan internal</strong>{" "}
            buku besar donasi (bukan saldo rekening bank aktual). Dana zakat tidak
            termasuk dalam saldo pencairan program donasi.
          </p>
        </div>
      </Card>

      {readOnly ? (
        <Card className="p-4 text-xs text-ink-600">
          Anda masuk sebagai <strong>Pemantau Keuangan</strong>. Pengajuan pencairan dana hanya dapat dilakukan oleh pemilik utama lembaga.
        </Card>
      ) : programs.length === 0 ? (
        <EmptyState
          title="Belum ada program siap dicairkan"
          description="Pencairan dana hanya tersedia untuk program yang berstatus Aktif atau Selesai."
        />
      ) : (
        <Card className="space-y-3 p-4">
          <h2 className="text-sm font-bold text-ink-900">
            Ajukan Pencairan Dana
          </h2>

          {activeProgram && (
            <div className="rounded-lg bg-secondary p-3 text-xs">
              <p className="text-ink-500">Saldo pencatatan internal tersedia</p>
              <p className="text-base font-bold text-primary">
                {formatRupiah(activeProgram.availableBalance)}
              </p>
              <p className="mt-0.5 text-[11px] text-ink-500">
                Ledger donasi bersih {formatRupiah(activeProgram.netDonationLedger)} ·
                Pencairan tertahan/selesai{" "}
                {formatRupiah(activeProgram.reservedWithdrawals)}
              </p>
            </div>
          )}

          <form action={formAction} className="space-y-3">
            <Select
              label="Program"
              name="programId"
              value={selectedProgramId}
              onChange={(e) => setSelectedProgramId(e.target.value)}
              options={programs.map((p) => ({
                value: p.id,
                label: `${p.title} (${formatRupiah(p.availableBalance)})`,
              }))}
            />
            <Input
              label="Nominal Pencairan (Rp)"
              name="amount"
              type="number"
              min={10000}
              value={form.amount}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, amount: e.target.value }))
              }
              placeholder="Contoh: 500000"
            />
            <Textarea
              label="Tujuan Penggunaan Dana (min. 20 karakter)"
              name="purpose"
              rows={3}
              value={form.purpose}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, purpose: e.target.value }))
              }
              placeholder="Jelaskan rencana penyaluran dan rincian kebutuhan..."
            />
            <Input
              label="Nama Bank"
              name="bankName"
              value={form.bankName}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, bankName: e.target.value }))
              }
              placeholder="Contoh: Bank Syariah Indonesia (BSI)"
            />
            <Input
              label="Nomor Rekening"
              name="accountNumber"
              value={form.accountNumber}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, accountNumber: e.target.value }))
              }
              placeholder="Hanya angka, disimpan secara privat"
            />
            <Input
              label="Nama Pemilik Rekening"
              name="accountHolder"
              value={form.accountHolder}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, accountHolder: e.target.value }))
              }
              placeholder="Sesuai buku tabungan lembaga"
            />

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

            <Button type="submit" className="w-full" loading={isPending}>
              Kirim Pengajuan Pencairan
            </Button>
          </form>
        </Card>
      )}

      <div className="space-y-2.5">
        <h3 className="text-sm font-bold text-ink-900">
          Riwayat Pengajuan ({withdrawals.length})
        </h3>
        {withdrawals.length === 0 ? (
          <EmptyState
            title="Belum ada pengajuan pencairan"
            description="Riwayat pencairan program Anda akan tampil di sini."
          />
        ) : (
          withdrawals.map((w) => (
            <Card key={w.id} className="space-y-2 p-3.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink-900">
                    {w.program.title}
                  </p>
                  <p className="font-bold text-primary">
                    {formatRupiah(w.amount)}
                  </p>
                </div>
                <StatusBadge status={w.status} />
              </div>

              <p className="text-ink-700">{w.purpose}</p>
              <p className="text-ink-500">
                {w.bankName} · {w.maskedAccountNumber} · a.n. {w.accountHolder}
              </p>
              <p className="text-[11px] text-ink-500">
                Diajukan {formatDate(w.createdAt, "short")}
                {w.transferReference ? ` · Ref: ${w.transferReference}` : ""}
              </p>

              {w.rejectionReason && (
                <p className="rounded bg-danger-soft p-2 text-red-900">
                  Ditolak: {w.rejectionReason}
                </p>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {!readOnly && w.status === WithdrawalStatus.PENDING && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    loading={cancelPending}
                    onClick={() =>
                      startCancel(async () => {
                        const res = await cancelWithdrawalAction(w.id);
                        showToast({
                          message: res.message,
                          variant: res.ok ? "success" : "error",
                        });
                      })
                    }
                  >
                    Batalkan Pengajuan
                  </Button>
                )}
                {w.hasProof && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleOpenProof(w.id)}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Lihat Bukti Transfer</span>
                  </Button>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
