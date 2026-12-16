import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DONATION_STATUS_META } from "@/config/donation";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";
import { getUserZakat } from "@/features/zakat/services/get-user-zakat";
import { requirePageUser } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detail Zakat",
};

interface RiwayatZakatDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function RiwayatZakatDetailPage({
  params,
}: RiwayatZakatDetailPageProps) {
  const { id } = await params;
  const user = await requirePageUser(`/akun/riwayat/zakat/${id}`);
  const zakat = await getUserZakat(user.id, id);

  if (!zakat) {
    notFound();
  }

  const statusMeta = DONATION_STATUS_META[zakat.status];

  return (
    <div className="space-y-4 px-4 py-4">
      <Link
        href="/akun/riwayat?tab=zakat"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Riwayat Zakat</span>
      </Link>

      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="text-xs text-ink-500">Order ID</p>
            <p className="font-mono text-xs font-semibold text-ink-900">
              {zakat.orderId}
            </p>
          </div>
          <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
        </div>

        <div className="border-y border-border-subtle py-3">
          <p className="text-xs text-ink-500">Nominal Zakat</p>
          <p className="text-xl font-bold text-primary">
            {formatRupiah(zakat.amount)}
          </p>
        </div>

        <div className="space-y-2.5 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Jenis Zakat</span>
            <span className="text-right font-semibold text-ink-900">
              {ZAKAT_TYPE_LABELS[zakat.zakatType]}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Metode Pembayaran</span>
            <span className="text-right uppercase text-ink-900">
              {zakat.paymentType || "Belum dipilih"}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Tanggal Dibuat</span>
            <span className="text-right text-ink-900">
              {formatDate(zakat.createdAt, "datetime")}
            </span>
          </div>
          {zakat.paidAt && (
            <div className="flex justify-between gap-2">
              <span className="text-ink-500">Waktu Bayar</span>
              <span className="text-right text-ink-900">
                {formatDate(zakat.paidAt, "datetime")}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Nama Muzakki</span>
            <span className="text-right text-ink-900">
              {zakat.isAnonymous
                ? `${zakat.muzakkiName} (Tampil Anonim)`
                : zakat.muzakkiName}
            </span>
          </div>
        </div>

        {(zakat.summary.explanation || zakat.summary.calculatedAmount !== null) && (
          <div className="space-y-1.5 rounded-lg bg-slate-50 p-3 text-xs text-ink-700">
            <p className="font-semibold text-ink-900">Ringkasan Perhitungan</p>
            {zakat.summary.calculatedAmount !== null && (
              <p>
                Hasil kalkulator:{" "}
                <strong>{formatRupiah(zakat.summary.calculatedAmount)}</strong>
              </p>
            )}
            {zakat.summary.explanation && <p>{zakat.summary.explanation}</p>}
            {zakat.summary.sourceNote && (
              <p className="text-ink-500">Acuan: {zakat.summary.sourceNote}</p>
            )}
          </div>
        )}

        {zakat.status === "PAID" && (
          <a
            href={`/api/receipts/${encodeURIComponent(zakat.orderId)}`}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            <span>Unduh Bukti Setor Zakat (PDF)</span>
          </a>
        )}

        {zakat.status === "PENDING" && (
          <Link
            href={`/zakat/status/${encodeURIComponent(zakat.orderId)}`}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Lanjutkan Pembayaran
          </Link>
        )}
      </Card>
    </div>
  );
}
