"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FundType } from "@prisma/client";
import { ZAKAT_ASNAF_INFO, ZAKAT_ASNAF_ORDER } from "@/config/zakat";
import {
  createDistributionAction,
  createDistributionReportAction,
  publishDistributionReportAction,
  type DistributionActionState,
} from "@/features/distributions/actions/distribution-actions";
import { formatDate, formatRupiah } from "@/lib/utils/format";

const INITIAL_STATE: DistributionActionState = { status: "idle" };

export function RecordDistributionForm({
  programs,
  paidWithdrawals,
}: {
  programs: Array<{ id: string; title: string }>;
  paidWithdrawals: Array<{
    id: string;
    programId: string;
    amount: string;
    transferReference: string | null;
    program: { title: string };
  }>;
}) {
  const router = useRouter();
  const [fundType, setFundType] = useState<FundType>(FundType.DONATION);
  const [state, formAction, isPending] = useActionState(
    createDistributionAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state.status, router]);

  return (
    <Card className="space-y-3">
      <h3 className="text-sm font-bold text-ink-900">Catat Penyaluran Dana</h3>
      <div className="flex items-start gap-2 rounded-lg bg-warning-soft/50 p-3 text-xs text-amber-900">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          Jangan mencantumkan data pribadi penerima manfaat (NIK, nomor HP, atau
          alamat detail) tanpa persetujuan. Gunakan deskripsi umum seperti kelompok
          wilayah dan jumlah keluarga penerima.
        </p>
      </div>

      <form action={formAction} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Program"
            name="programId"
            options={programs.map((p) => ({ value: p.id, label: p.title }))}
          />
          <Select
            label="Referensi Pencairan PAID (Opsional)"
            name="withdrawalId"
            options={[
              { value: "", label: "Tanpa referensi spesifik" },
              ...paidWithdrawals.map((w) => ({
                value: w.id,
                label: `${w.program.title} · ${formatRupiah(w.amount)} (${w.transferReference ?? "-"})`,
              })),
            ]}
          />
          <Input
            label="Nominal Disalurkan (Rp)"
            name="amount"
            type="number"
            min={1}
            required
          />
          <Input
            label="Tanggal Penyaluran"
            name="distributedAt"
            type="date"
            required
          />
          <Select
            label="Pos Sumber Dana"
            name="fundType"
            value={fundType}
            onChange={(e) => setFundType(e.target.value as FundType)}
            options={[
              { value: FundType.DONATION, label: "Donasi / Sedekah / Wakaf" },
              { value: FundType.ZAKAT, label: "Dana Zakat (Wajib 8 Asnaf)" },
              { value: FundType.FIDYAH_KAFARAT, label: "Fidyah & Kafarat (Fakir Miskin)" },
            ]}
          />
          <Input
            label="Jumlah Penerima Manfaat (opsional)"
            name="beneficiaryCount"
            type="number"
            min={1}
            placeholder="Contoh: 45"
          />
        </div>
        {fundType === FundType.ZAKAT && (
          <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
            <Select
              label="Golongan 8 Asnaf (Wajib untuk Zakat)"
              name="zakatAsnaf"
              required
              options={[
                { value: "", label: "Pilih golongan asnaf..." },
                ...ZAKAT_ASNAF_ORDER.map((asnaf) => ({
                  value: asnaf,
                  label: `${ZAKAT_ASNAF_INFO[asnaf].label} — ${ZAKAT_ASNAF_INFO[asnaf].description}`,
                })),
              ]}
            />
            <p className="text-[11px] text-ink-600">
              Catatan operasional: pastikan porsi hak Amil tetap berada dalam
              batas wajar kebijakan syariah lembaga (umumnya maksimal 12,5% atau 1/8).
            </p>
          </div>
        )}
        <Input
          label="Penerima Manfaat (Deskripsi Umum)"
          name="recipientDescription"
          placeholder="Contoh: 45 keluarga dhuafa di Kecamatan Sukasari"
          required
        />
        <Textarea
          label="Keterangan Penyaluran"
          name="description"
          rows={2}
          placeholder="Rincian bantuan yang disalurkan..."
          required
        />
        <label className="flex items-center gap-2 text-xs text-ink-700">
          <input type="checkbox" name="isDemo" className="h-4 w-4" />
          <span>Tandai sebagai data contoh/demo</span>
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
          Simpan Penyaluran
        </Button>
      </form>
    </Card>
  );
}

export function DistributionReportForm({
  programs,
  distributions,
  initial,
  revisionOfId,
}: {
  programs: Array<{ id: string; title: string }>;
  distributions: Array<{
    id: string;
    programId: string;
    amount: string;
    distributedAt: Date;
    recipientDescription: string;
  }>;
  initial?: {
    reportId: string;
    programId: string;
    title: string;
    summary: string;
    periodStart: string;
    periodEnd: string;
    selectedIds: string[];
    isDemo: boolean;
  };
  revisionOfId?: string;
}) {
  const router = useRouter();
  const [selectedProgramId, setSelectedProgramId] = useState(
    initial?.programId ?? programs[0]?.id ?? "",
  );
  const [state, formAction, isPending] = useActionState(
    createDistributionReportAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state.status, router]);

  const filteredDistributions = distributions.filter(
    (d) => d.programId === selectedProgramId,
  );

  return (
    <Card className="space-y-3">
      <h3 className="text-sm font-bold text-ink-900">
        {revisionOfId
          ? "Buat Laporan Revisi"
          : initial
            ? "Edit Draft Laporan Penyaluran"
            : "Buat Laporan Penyaluran Baru"}
      </h3>
      <p className="text-xs text-ink-500">
        Total dana disalurkan pada laporan dihitung otomatis dari entri penyaluran
        yang dipilih dan tidak bisa diketik manual.
      </p>

      <form action={formAction} className="space-y-3">
        {initial && <input type="hidden" name="reportId" value={initial.reportId} />}
        {revisionOfId && (
          <input type="hidden" name="revisionOfId" value={revisionOfId} />
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Program"
            name="programId"
            value={selectedProgramId}
            onChange={(e) => setSelectedProgramId(e.target.value)}
            options={programs.map((p) => ({ value: p.id, label: p.title }))}
          />
          <Input
            label="Judul Laporan"
            name="title"
            defaultValue={initial?.title ?? ""}
            placeholder="Contoh: Laporan Penyaluran Tahap 1"
            required
          />
          <Input
            label="Awal Periode"
            name="periodStart"
            type="date"
            defaultValue={initial?.periodStart ?? ""}
            required
          />
          <Input
            label="Akhir Periode"
            name="periodEnd"
            type="date"
            defaultValue={initial?.periodEnd ?? ""}
            required
          />
        </div>

        <Textarea
          label="Ringkasan Laporan"
          name="summary"
          rows={3}
          defaultValue={initial?.summary ?? ""}
          placeholder="Ringkasan pelaksanaan penyaluran pada periode ini..."
          required
        />

        {revisionOfId && (
          <Textarea
            label="Catatan Revisi (min. 10 karakter)"
            name="revisionNote"
            rows={2}
            placeholder="Jelaskan bagian yang diperbaiki dari laporan sebelumnya..."
            required
          />
        )}

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-ink-900">
            Pilih Entri Penyaluran ({filteredDistributions.length} tersedia pada program ini)
          </p>
          {filteredDistributions.length === 0 ? (
            <p className="text-xs text-ink-500">
              Belum ada catatan penyaluran untuk program ini.
            </p>
          ) : (
            <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-border-subtle p-2.5 text-xs">
              {filteredDistributions.map((d) => (
                <label key={d.id} className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    name="distributionIds"
                    value={d.id}
                    defaultChecked={initial?.selectedIds.includes(d.id)}
                    className="mt-0.5 h-4 w-4"
                  />
                  <span>
                    <strong>{formatRupiah(d.amount)}</strong> ·{" "}
                    {formatDate(d.distributedAt, "short")} — {d.recipientDescription}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        <label className="flex items-center gap-2 text-xs text-ink-700">
          <input
            type="checkbox"
            name="isDemo"
            defaultChecked={initial?.isDemo}
            className="h-4 w-4"
          />
          <span>Tandai laporan ini sebagai contoh/demo</span>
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

        <Button
          type="submit"
          size="sm"
          loading={isPending}
          disabled={filteredDistributions.length === 0}
        >
          {initial ? "Perbarui Draft Laporan" : "Simpan Draft Laporan"}
        </Button>
      </form>
    </Card>
  );
}

export function PublishReportButton({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <div className="space-y-1">
      <Button
        type="button"
        size="sm"
        loading={isPending}
        onClick={() =>
          startTransition(async () => {
            const res = await publishDistributionReportAction(reportId);
            setMsg(res.message);
            if (res.ok) router.refresh();
          })
        }
      >
        Publikasikan Laporan
      </Button>
      {msg && <p className="text-xs text-ink-700">{msg}</p>}
    </div>
  );
}
