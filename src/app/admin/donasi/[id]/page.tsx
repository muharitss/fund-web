import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { TransactionAdminActions } from "@/components/admin/transaction-admin-actions";
import { Card } from "@/components/ui/card";
import { getAdminDonationDetail } from "@/features/admin/services/list-transactions";
import { requirePageRole } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detail Donasi | Admin",
};

export default async function AdminDonationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageRole("/admin/donasi", Role.ADMIN);
  const { id } = await params;
  const donation = await getAdminDonationDetail(id);
  if (!donation) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/admin/donasi"
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kembali</span>
      </Link>

      <PageHeader
        title={`Donasi ${donation.orderId}`}
        description={`Program: ${donation.program.title}`}
        actions={<StatusBadge status={donation.status} />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-2 text-xs">
          <h3 className="text-sm font-bold text-ink-900">Informasi Transaksi</h3>
          <div className="grid grid-cols-2 gap-2">
            <span className="text-ink-500">Nominal (Immutable)</span>
            <span className="font-bold text-primary">{formatRupiah(donation.amount)}</span>
            <span className="text-ink-500">Nama Donatur</span>
            <span className="font-medium text-ink-900">
              {donation.donorName} {donation.isAnonymous ? "(Tampil Anonim di Publik)" : ""}
            </span>
            <span className="text-ink-500">Email / Telepon (Admin)</span>
            <span className="text-ink-700">
              {donation.donorEmail ?? "-"} / {donation.donorPhone ?? "-"}
            </span>
            <span className="text-ink-500">Atas Nama</span>
            <span className="text-ink-700">{donation.onBehalfOf ?? "-"}</span>
            <span className="text-ink-500">Waktu Lunas</span>
            <span className="text-ink-700">
              {donation.paidAt ? formatDate(donation.paidAt, "datetime") : "-"}
            </span>
            <span className="text-ink-500">Atribusi Fundraiser</span>
            <span className="text-ink-700">
              {donation.fundraiserAttribution
                ? `${donation.fundraiserAttribution.referral.fundraiser.displayName} (${donation.fundraiserAttribution.referral.code})`
                : "-"}
            </span>
          </div>
        </Card>

        <Card className="space-y-2 text-xs">
          <h3 className="text-sm font-bold text-ink-900">PaymentTransaction</h3>
          {donation.payment ? (
            <div className="grid grid-cols-2 gap-2">
              <span className="text-ink-500">Provider</span>
              <span>{donation.payment.provider}</span>
              <span className="text-ink-500">Status Payment</span>
              <StatusBadge status={donation.payment.status} />
              <span className="text-ink-500">Metode Bayar</span>
              <span>{donation.payment.paymentType ?? "-"}</span>
              <span className="text-ink-500">Provider Tx ID</span>
              <span className="break-all">{donation.payment.providerTransactionId ?? "-"}</span>
            </div>
          ) : (
            <p className="text-ink-500">Belum ada catatan PaymentTransaction.</p>
          )}
        </Card>
      </div>

      <Card>
        <TransactionAdminActions
          orderId={donation.orderId}
          referenceType="DONATION"
          referenceId={donation.id}
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <h3 className="text-sm font-bold text-ink-900">
            Timeline Webhook ({donation.webhooks.length})
          </h3>
          {donation.webhooks.length === 0 ? (
            <p className="text-xs text-ink-500">Belum ada event webhook.</p>
          ) : (
            <ul className="divide-y divide-border-subtle text-xs">
              {donation.webhooks.map((wh) => (
                <li key={wh.id} className="space-y-0.5 py-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-ink-900">
                      {wh.transactionStatus} · {wh.result}
                    </span>
                    <span className="text-ink-500">
                      {formatDate(wh.createdAt, "datetime")}
                    </span>
                  </div>
                  <p className="text-ink-500">
                    Signature: {wh.signatureValid ? "Valid" : "Tidak Valid"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-3">
          <h3 className="text-sm font-bold text-ink-900">
            Entri Buku Besar / Ledger ({donation.ledgerEntries.length})
          </h3>
          {donation.ledgerEntries.length === 0 ? (
            <p className="text-xs text-ink-500">Belum ada entri ledger.</p>
          ) : (
            <ul className="divide-y divide-border-subtle text-xs">
              {donation.ledgerEntries.map((entry) => (
                <li key={entry.id} className="space-y-0.5 py-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-ink-900">{entry.entryType}</span>
                    <span className="font-bold text-ink-900">
                      {formatRupiah(entry.amount)}
                    </span>
                  </div>
                  <p className="text-ink-500">{entry.description}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
