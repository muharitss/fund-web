import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DONATION_STATUS_META, PRAYER_STATUS_META } from "@/config/donation";
import { getUserDonation } from "@/features/donations/services/get-user-donation";
import { requirePageUser } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detail Donasi",
};

interface RiwayatDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function RiwayatDonasiDetailPage({
  params,
}: RiwayatDetailPageProps) {
  const { id } = await params;
  const user = await requirePageUser(`/akun/riwayat/${id}`);
  const donation = await getUserDonation(user.id, id);

  if (!donation) {
    notFound();
  }

  const statusMeta = DONATION_STATUS_META[donation.status];
  const prayerMeta = donation.prayerStatus
    ? PRAYER_STATUS_META[donation.prayerStatus]
    : null;

  return (
    <div className="space-y-4 px-4 py-4">
      <Link
        href="/akun/riwayat"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Riwayat</span>
      </Link>

      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="text-xs text-ink-500">Order ID</p>
            <p className="font-mono text-xs font-semibold text-ink-900">
              {donation.orderId}
            </p>
          </div>
          <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
        </div>

        <div className="border-y border-border-subtle py-3">
          <p className="text-xs text-ink-500">Nominal Donasi</p>
          <p className="text-xl font-bold text-primary">
            {formatRupiah(donation.amount)}
          </p>
        </div>

        <div className="space-y-2.5 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Program</span>
            <Link
              href={`/program/${donation.program.slug}`}
              className="max-w-[60%] text-right font-semibold text-primary hover:underline"
            >
              {donation.program.title}
            </Link>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Metode Pembayaran</span>
            <span className="text-right uppercase text-ink-900">
              {donation.paymentType || "Belum dipilih"}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Tanggal Dibuat</span>
            <span className="text-right text-ink-900">
              {formatDate(donation.createdAt, "datetime")}
            </span>
          </div>
          {donation.paidAt && (
            <div className="flex justify-between gap-2">
              <span className="text-ink-500">Waktu Bayar</span>
              <span className="text-right text-ink-900">
                {formatDate(donation.paidAt, "datetime")}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Nama Donatur</span>
            <span className="text-right text-ink-900">
              {donation.isAnonymous
                ? `${donation.donorName} (Tampil Anonim)`
                : donation.donorName}
            </span>
          </div>
          {donation.onBehalfOf && (
            <div className="flex justify-between gap-2">
              <span className="text-ink-500">Atas Nama</span>
              <span className="text-right font-medium text-ink-900">
                {donation.onBehalfOf}
              </span>
            </div>
          )}
        </div>

        {donation.wakafPledgeText && (
          <div className="space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
            <p className="text-xs font-bold text-emerald-800">
              Ikrar Niat Wakaf Digital
            </p>
            <p className="text-xs leading-relaxed text-ink-900">
              {donation.wakafPledgeText}
            </p>
            {donation.wakafAcceptedAt && (
              <p className="text-[11px] text-ink-500">
                Disetujui pada {formatDate(donation.wakafAcceptedAt, "datetime")}
              </p>
            )}
          </div>
        )}

        {donation.message && (
          <div className="space-y-2 rounded-lg bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink-700">Doa / Pesan</p>
              {prayerMeta && (
                <Badge variant={prayerMeta.variant}>{prayerMeta.label}</Badge>
              )}
            </div>
            <p className="text-sm leading-relaxed text-ink-700">
              &ldquo;{donation.message}&rdquo;
            </p>
          </div>
        )}

        {donation.status === "PAID" && (
          <a
            href={`/api/receipts/${encodeURIComponent(donation.orderId)}`}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            <span>
              {donation.isWakaf
                ? "Unduh Sertifikat Wakaf (PDF)"
                : "Unduh Kwitansi Donasi (PDF)"}
            </span>
          </a>
        )}

        {donation.status === "PENDING" && (
          <Link
            href={`/donasi/status/${encodeURIComponent(donation.orderId)}`}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Lanjutkan Pembayaran
          </Link>
        )}
      </Card>
    </div>
  );
}
