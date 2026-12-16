import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getPublicDocumentVerification } from "@/features/receipts/services/build-receipt-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verifikasi Dokumen",
  description:
    "Verifikasi keaslian Kwitansi Donasi dan Bukti Setor Zakat (BSZ) Fund & Zakat.",
};

export default async function VerifikasiDokumenPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const decoded = decodeURIComponent(orderId).trim().toUpperCase();
  const doc = await getPublicDocumentVerification(decoded);

  if (!doc) {
    notFound();
  }

  return (
    <div className="space-y-4 px-4 py-6">
      <Card className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={
                doc.isVerifiedPaid
                  ? "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"
                  : "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700"
              }
            >
              {doc.isVerifiedPaid ? (
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Clock className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="text-xs text-ink-500">
                {doc.kind === "ZAKAT"
                  ? "Bukti Setor Zakat (BSZ)"
                  : "Kwitansi Donasi"}
              </p>
              <h1 className="text-base font-bold text-ink-900">
                {doc.isVerifiedPaid
                  ? "Sah / Terverifikasi PAID"
                  : "Belum Terverifikasi PAID"}
              </h1>
            </div>
          </div>
          <Badge variant={doc.isVerifiedPaid ? "success" : "warning"}>
            {doc.isVerifiedPaid ? "SAH" : doc.status}
          </Badge>
        </div>

        {doc.isDemo && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            Dokumen ini berasal dari transaksi mode demo/simulasi.
          </div>
        )}

        <dl className="space-y-2.5 rounded-lg border border-border-subtle bg-secondary p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-500">Nomor Dokumen</dt>
            <dd className="font-mono font-semibold text-ink-900">
              {doc.documentNumber}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-500">Order ID</dt>
            <dd className="font-mono text-ink-900">{doc.orderId}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-500">Jenis Dana</dt>
            <dd className="font-semibold text-ink-900">
              {doc.kind === "ZAKAT" ? "Zakat" : "Donasi Umum"}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-2">
            <dt className="text-ink-500">
              {doc.kind === "ZAKAT" ? "Jenis Zakat" : "Program"}
            </dt>
            <dd className="max-w-[60%] text-right font-semibold text-ink-900">
              {doc.fundLabel}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-500">Nominal</dt>
            <dd className="font-bold text-primary">{doc.formattedAmount}</dd>
          </div>
          {doc.formattedPaidAt && (
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-500">Tanggal Bayar</dt>
              <dd className="text-ink-900">{doc.formattedPaidAt}</dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-500">Penerbit</dt>
            <dd className="text-right font-medium text-ink-900">
              {doc.orgName}
            </dd>
          </div>
        </dl>

        <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-ink-600">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <p>
            Demi menjaga privasi, data pribadi donatur/muzakki (email, nomor
            telepon, dan alamat) tidak ditampilkan pada halaman verifikasi
            publik ini.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border-subtle bg-white px-4 text-sm font-semibold text-ink-900 hover:bg-slate-50"
        >
          Kembali ke Beranda
        </Link>
      </Card>
    </div>
  );
}
