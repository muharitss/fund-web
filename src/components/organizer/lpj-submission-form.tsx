"use client";

import { useActionState, useState } from "react";
import { OrganizerLPJStatus, WithdrawalStatus } from "@prisma/client";
import { FileCheck2, Pencil } from "lucide-react";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  saveOrganizerLpjAction,
  type LpjActionState,
} from "@/features/distributions/actions/lpj-actions";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { formatDate, formatJakartaDateInput, formatRupiah } from "@/lib/utils/format";

export interface PaidWithdrawalForLpj {
  id: string;
  amount: string;
  status: WithdrawalStatus;
  transferReference: string | null;
  paidAt: Date | null;
  program: { title: string };
}

export interface OrganizerLpjListItem {
  id: string;
  withdrawalId: string;
  title: string;
  realizedAmount: string;
  distributedAt: Date;
  recipientDescription: string;
  activitySummary: string;
  evidenceUrls: string[];
  status: OrganizerLPJStatus;
  revisionNote: string | null;
  program: { title: string };
}

const INITIAL_STATE: LpjActionState = { status: "idle" };

function makeEmptyForm(defaultWithdrawalId: string) {
  return {
    withdrawalId: defaultWithdrawalId,
    title: "",
    realizedAmount: "",
    distributedAt: "",
    recipientDescription: "",
    activitySummary: "",
    evidenceUrlsText: "",
  };
}

export function LpjSubmissionForm({
  withdrawals,
  submissions,
  canUploadImages,
  readOnly = false,
}: {
  withdrawals: PaidWithdrawalForLpj[];
  submissions: OrganizerLpjListItem[];
  canUploadImages: boolean;
  readOnly?: boolean;
}) {
  const paidWithdrawals = withdrawals.filter(
    (w) => w.status === WithdrawalStatus.PAID,
  );
  const defaultWithdrawalId = paidWithdrawals[0]?.id ?? "";
  const [editing, setEditing] = useState<OrganizerLpjListItem | null>(null);
  const [form, setForm] = useState(() => makeEmptyForm(defaultWithdrawalId));
  const [fileInputKey, setFileInputKey] = useState(0);
  const [state, formAction, pending] = useActionState(
    saveOrganizerLpjAction,
    INITIAL_STATE,
  );

  useActionFeedback(state, {
    onSuccess: () => {
      setEditing(null);
      setForm(makeEmptyForm(defaultWithdrawalId));
      setFileInputKey((prev) => prev + 1);
    },
  });

  function startEdit(item: OrganizerLpjListItem) {
    setEditing(item);
    setForm({
      withdrawalId: item.withdrawalId,
      title: item.title,
      realizedAmount: item.realizedAmount,
      distributedAt: formatJakartaDateInput(item.distributedAt),
      recipientDescription: item.recipientDescription,
      activitySummary: item.activitySummary,
      evidenceUrlsText: item.evidenceUrls.join("\n"),
    });
    setFileInputKey((prev) => prev + 1);
  }

  function cancelEdit() {
    setEditing(null);
    setForm(makeEmptyForm(defaultWithdrawalId));
    setFileInputKey((prev) => prev + 1);
  }

  return (
    <div className="space-y-3">
      {!readOnly && paidWithdrawals.length > 0 && (
        <Card className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="text-sm font-bold text-ink-900">
                {editing ? "Perbarui LPJ Pencairan" : "Ajukan LPJ Penyaluran"}
              </h3>
            </div>
            {editing && (
              <button
                type="button"
                onClick={cancelEdit}
                className="text-xs font-semibold text-ink-500 hover:text-ink-900"
              >
                Batal Edit
              </button>
            )}
          </div>

          <form action={formAction} className="space-y-3">
            {editing && (
              <>
                <input type="hidden" name="lpjId" value={editing.id} />
                <input
                  type="hidden"
                  name="withdrawalId"
                  value={editing.withdrawalId}
                />
              </>
            )}
            <Select
              label="Pencairan PAID"
              name={editing ? undefined : "withdrawalId"}
              disabled={Boolean(editing)}
              value={form.withdrawalId}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, withdrawalId: e.target.value }))
              }
              options={paidWithdrawals.map((w) => ({
                value: w.id,
                label: `${w.program.title} · ${formatRupiah(w.amount)}`,
              }))}
            />
            <Input
              label="Judul Laporan LPJ"
              name="title"
              required
              minLength={5}
              maxLength={160}
              value={form.title}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="Contoh: Penyaluran Bantuan Pangan Tahap 1"
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Nominal Realisasi (Rp)"
                name="realizedAmount"
                type="number"
                min={1}
                required
                value={form.realizedAmount}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    realizedAmount: e.target.value,
                  }))
                }
              />
              <Input
                label="Tanggal Penyaluran"
                name="distributedAt"
                type="date"
                required
                value={form.distributedAt}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    distributedAt: e.target.value,
                  }))
                }
              />
            </div>
            <Textarea
              label="Deskripsi Penerima Manfaat (min. 10 karakter)"
              name="recipientDescription"
              rows={2}
              required
              value={form.recipientDescription}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  recipientDescription: e.target.value,
                }))
              }
              placeholder="Contoh: 45 keluarga dhuafa di Kecamatan X"
            />
            <Textarea
              label="Uraian Kegiatan Penyaluran (min. 20 karakter)"
              name="activitySummary"
              rows={3}
              required
              value={form.activitySummary}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  activitySummary: e.target.value,
                }))
              }
              placeholder="Jelaskan kegiatan penyaluran, jumlah paket, dan kondisi lapangan..."
            />
            {canUploadImages && (
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-ink-700">
                  Unggah Foto/Bukti Penyaluran (maks. 5)
                </label>
                <input
                  key={fileInputKey}
                  type="file"
                  name="evidenceFiles"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="block w-full text-xs text-ink-700 file:mr-2 file:min-h-10 file:rounded-lg file:border file:border-border-subtle file:bg-slate-50 file:px-3 file:text-xs file:font-semibold"
                />
              </div>
            )}
            <Textarea
              label="Tautan Bukti Tambahan (opsional, 1 URL per baris)"
              name="evidenceUrlsText"
              rows={2}
              value={form.evidenceUrlsText}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  evidenceUrlsText: e.target.value,
                }))
              }
              placeholder="https://..."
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

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="submit"
                name="submitMode"
                value="draft"
                variant="outline"
                loading={pending}
              >
                Simpan Draft
              </Button>
              <Button
                type="submit"
                name="submitMode"
                value="submit"
                loading={pending}
              >
                Kirim LPJ
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="space-y-2.5 p-4">
        <h3 className="text-sm font-bold text-ink-900">
          Daftar LPJ Penyaluran ({submissions.length})
        </h3>
        {submissions.length === 0 ? (
          <p className="text-xs text-ink-500">
            Belum ada LPJ penyaluran yang diajukan untuk pencairan PAID.
          </p>
        ) : (
          <ul className="space-y-2">
            {submissions.map((item) => {
              const canEdit =
                !readOnly &&
                (item.status === OrganizerLPJStatus.DRAFT ||
                  item.status === OrganizerLPJStatus.REVISION_REQUIRED);
              return (
                <li
                  key={item.id}
                  className="space-y-1.5 rounded-lg border border-border-subtle bg-secondary p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink-900">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-ink-500">
                        {item.program.title} · {formatRupiah(item.realizedAmount)} ·{" "}
                        {formatDate(item.distributedAt, "short")}
                      </p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                  {item.revisionNote && (
                    <p className="rounded bg-amber-50 p-2 text-[11px] text-amber-900">
                      Catatan revisi: {item.revisionNote}
                    </p>
                  )}
                  {canEdit && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => startEdit(item)}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit &amp; Kirim Ulang</span>
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
