import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { WithdrawalAdminActions } from "@/components/admin/withdrawal-admin-actions";
import { Card } from "@/components/ui/card";
import { getAdminWithdrawalDetail } from "@/features/withdrawals/services/list-withdrawals";
import { requirePageRole } from "@/lib/auth/guards";
import { isCloudinaryConfigured } from "@/lib/cloudinary/upload";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detail Pencairan | Admin",
};

export default async function AdminWithdrawalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageRole("/admin/pencairan", Role.ADMIN);
  const { id } = await params;
  const withdrawal = await getAdminWithdrawalDetail(id);
  if (!withdrawal) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/admin/pencairan"
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kembali</span>
      </Link>

      <PageHeader
        title={`Pencairan ${formatRupiah(withdrawal.amount)}`}
        description={`Program: ${withdrawal.program.title} · Organizer: ${withdrawal.organizer.name}`}
        actions={<StatusBadge status={withdrawal.status} />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-2 text-xs">
          <h3 className="text-sm font-bold text-ink-900">Detail Rekening &amp; Tujuan</h3>
          <div className="grid grid-cols-2 gap-2">
            <span className="text-ink-500">Bank</span>
            <span className="font-semibold text-ink-900">{withdrawal.bankName}</span>
            <span className="text-ink-500">Nomor Rekening (Privat Admin)</span>
            <span className="font-mono font-semibold text-ink-900">
              {withdrawal.accountNumber}
            </span>
            <span className="text-ink-500">Pemilik Rekening</span>
            <span className="font-medium text-ink-900">{withdrawal.accountHolder}</span>
            <span className="text-ink-500">Referensi Transfer</span>
            <span>{withdrawal.transferReference ?? "-"}</span>
            <span className="text-ink-500">Waktu Transfer</span>
            <span>
              {withdrawal.paidAt ? formatDate(withdrawal.paidAt, "datetime") : "-"}
            </span>
          </div>
          <div className="border-t border-border-subtle pt-2">
            <p className="text-ink-500">Tujuan Penggunaan Dana:</p>
            <p className="mt-1 text-ink-900">{withdrawal.purpose}</p>
          </div>
        </Card>

        <Card className="space-y-2 text-xs">
          <h3 className="text-sm font-bold text-ink-900">
            Saldo Pencatatan Internal Program
          </h3>
          <p className="text-ink-500">
            Catatan: saldo pencatatan internal, bukan saldo rekening bank aktual.
          </p>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <span className="text-ink-500">Ledger Donasi Bersih</span>
            <span className="font-semibold text-ink-900">
              {formatRupiah(withdrawal.balance.netDonationLedger)}
            </span>
            <span className="text-ink-500">Total Pencairan Aktif/Lunas</span>
            <span className="font-semibold text-ink-900">
              {formatRupiah(withdrawal.balance.reservedWithdrawals)}
            </span>
            <span className="text-ink-500">Sisa Saldo Tersedia</span>
            <span className="font-bold text-primary">
              {formatRupiah(withdrawal.balance.availableBalance)}
            </span>
          </div>
        </Card>
      </div>

      <Card>
        <WithdrawalAdminActions
          withdrawalId={withdrawal.id}
          status={withdrawal.status}
          hasProof={Boolean(withdrawal.proofStorageKey)}
          cloudinaryEnabled={isCloudinaryConfigured()}
        />
      </Card>

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">
          Entri Ledger &amp; Audit ({withdrawal.ledgerEntries.length} ledger,{" "}
          {withdrawal.auditLogs.length} audit)
        </h3>
        {withdrawal.ledgerEntries.length > 0 && (
          <ul className="divide-y divide-border-subtle text-xs">
            {withdrawal.ledgerEntries.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between py-2">
                <span>
                  {entry.entryType} · {entry.description}
                </span>
                <span className="font-bold">{formatRupiah(entry.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
