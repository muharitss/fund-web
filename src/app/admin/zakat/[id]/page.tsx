import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { TransactionAdminActions } from "@/components/admin/transaction-admin-actions";
import { Card } from "@/components/ui/card";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";
import { getAdminZakatDetail } from "@/features/admin/services/list-transactions";
import { requirePageRole } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detail Zakat | Admin",
};

export default async function AdminZakatDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageRole("/admin/zakat", Role.ADMIN);
  const { id } = await params;
  const zakat = await getAdminZakatDetail(id);
  if (!zakat) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/admin/zakat"
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kembali</span>
      </Link>

      <PageHeader
        title={`Zakat ${zakat.orderId}`}
        description={`Jenis: ${ZAKAT_TYPE_LABELS[zakat.zakatType]} · Rujukan konfigurasi: ${zakat.config.sourceNote}`}
        actions={<StatusBadge status={zakat.status} />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-2 text-xs">
          <h3 className="text-sm font-bold text-ink-900">Informasi Muzakki</h3>
          <div className="grid grid-cols-2 gap-2">
            <span className="text-ink-500">Nominal (Immutable)</span>
            <span className="font-bold text-primary">{formatRupiah(zakat.amount)}</span>
            <span className="text-ink-500">Nama Muzakki</span>
            <span className="font-medium text-ink-900">
              {zakat.muzakkiName} {zakat.isAnonymous ? "(Anonim)" : ""}
            </span>
            <span className="text-ink-500">Email / Telepon</span>
            <span>
              {zakat.muzakkiEmail ?? "-"} / {zakat.muzakkiPhone ?? "-"}
            </span>
            <span className="text-ink-500">Akun Pengguna</span>
            <span>
              {zakat.user ? (
                <Link
                  href={`/admin/pengguna/${zakat.user.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {zakat.user.name ?? zakat.user.email}
                </Link>
              ) : (
                "Guest"
              )}
            </span>
            <span className="text-ink-500">Waktu Lunas</span>
            <span>{zakat.paidAt ? formatDate(zakat.paidAt, "datetime") : "-"}</span>
          </div>
        </Card>

        <Card className="space-y-2 text-xs">
          <h3 className="text-sm font-bold text-ink-900">PaymentTransaction</h3>
          {zakat.payment ? (
            <div className="grid grid-cols-2 gap-2">
              <span className="text-ink-500">Provider</span>
              <span>{zakat.payment.provider}</span>
              <span className="text-ink-500">Status Payment</span>
              <StatusBadge status={zakat.payment.status} />
              <span className="text-ink-500">Metode Bayar</span>
              <span>{zakat.payment.paymentType ?? "-"}</span>
              <span className="text-ink-500">Provider Tx ID</span>
              <span className="break-all">{zakat.payment.providerTransactionId ?? "-"}</span>
            </div>
          ) : (
            <p className="text-ink-500">Belum ada catatan PaymentTransaction.</p>
          )}
        </Card>
      </div>

      <Card className="space-y-2 text-xs">
        <h3 className="text-sm font-bold text-ink-900">Snapshot Perhitungan</h3>
        <pre className="max-h-48 overflow-auto rounded-lg bg-slate-50 p-2 text-[11px] text-ink-700">
          {JSON.stringify(zakat.calculationSnapshot, null, 2)}
        </pre>
      </Card>

      <Card>
        <TransactionAdminActions
          orderId={zakat.orderId}
          referenceType="ZAKAT"
          referenceId={zakat.id}
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <h3 className="text-sm font-bold text-ink-900">
            Timeline Webhook ({zakat.webhooks.length})
          </h3>
          {zakat.webhooks.length === 0 ? (
            <p className="text-xs text-ink-500">Belum ada event webhook.</p>
          ) : (
            <ul className="divide-y divide-border-subtle text-xs">
              {zakat.webhooks.map((wh) => (
                <li key={wh.id} className="py-2">
                  <p className="font-semibold text-ink-900">
                    {wh.transactionStatus} · {wh.result}
                  </p>
                  <p className="text-ink-500">{formatDate(wh.createdAt, "datetime")}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-3">
          <h3 className="text-sm font-bold text-ink-900">
            Entri Buku Besar / Ledger ({zakat.ledgerEntries.length})
          </h3>
          {zakat.ledgerEntries.length === 0 ? (
            <p className="text-xs text-ink-500">Belum ada entri ledger.</p>
          ) : (
            <ul className="divide-y divide-border-subtle text-xs">
              {zakat.ledgerEntries.map((entry) => (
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

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">
          Riwayat Audit ({zakat.auditLogs.length})
        </h3>
        {zakat.auditLogs.length === 0 ? (
          <p className="text-xs text-ink-500">Belum ada catatan audit.</p>
        ) : (
          <ul className="divide-y divide-border-subtle text-xs">
            {zakat.auditLogs.map((log) => (
              <li key={log.id} className="flex items-center justify-between gap-2 py-2">
                <span className="font-semibold text-ink-900">
                  {log.action} · {log.actorType}
                </span>
                <span className="text-ink-500">{formatDate(log.createdAt, "datetime")}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
