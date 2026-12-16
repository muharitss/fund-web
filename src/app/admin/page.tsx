import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Clock,
  Coins,
  FileCheck2,
  FolderKanban,
  HeartHandshake,
  MessageSquareHeart,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { Card } from "@/components/ui/card";
import { getAdminOverview } from "@/features/admin/services/get-overview";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Overview Admin",
};

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [actor, rawSearch] = await Promise.all([
    requireAdminPagePermission("/admin", "OVERVIEW_VIEW"),
    searchParams,
  ]);
  const isForbiddenRedirect = rawSearch.forbidden === "1";
  const canViewFinance = hasAdminPermission(actor, "FINANCE_VIEW");
  const overview = await getAdminOverview();

  const maxDaily = Math.max(
    1,
    ...overview.dailyTrend.map((point) => Number(point.amount) || 0),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ringkasan Platform"
        description="Agregasi transaksi PAID aktual dari basis data. Zakat dan donasi dicatat terpisah."
      />

      {isForbiddenRedirect && (
        <Card className="border-red-200 bg-red-50 text-xs text-red-900">
          Anda tidak memiliki izin sub-role untuk mengakses halaman admin yang diminta.
        </Card>
      )}

      {overview.consistencyIssues.length > 0 && (
        <Card className="border-amber-200 bg-warning-soft/50">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div className="space-y-1 text-xs text-amber-900">
              <p className="font-semibold">
                Peringatan Konsistensi Saldo Program ({overview.consistencyIssues.length} program)
              </p>
              <p>
                Terdapat selisih antara cache <code>collectedAmount</code> dan
                agregasi transaksi PAID (pemeriksaan baca-saja):
              </p>
              <ul className="list-disc space-y-0.5 pl-4">
                {overview.consistencyIssues.slice(0, 5).map((issue) => (
                  <li key={issue.programId}>
                    <Link
                      href={`/admin/program/${issue.programId}`}
                      className="font-medium underline"
                    >
                      {issue.title}
                    </Link>{" "}
                    — Tercatat {formatRupiah(issue.collectedAmount)} vs PAID{" "}
                    {formatRupiah(issue.paidDonationsSum)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-ink-500">
            <span>Total Donasi (PAID)</span>
            <HeartHandshake className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="text-xl font-bold text-primary">
            {formatRupiah(overview.donationsPaid.totalAmount)}
          </p>
          <p className="text-xs text-ink-500">
            {overview.donationsPaid.count} transaksi lunas
          </p>
        </Card>

        <Card className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-ink-500">
            <span>Total Zakat (PAID)</span>
            <Coins className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="text-xl font-bold text-ink-900">
            {formatRupiah(overview.zakatPaid.totalAmount)}
          </p>
          <p className="text-xs text-ink-500">
            {overview.zakatPaid.count} transaksi terpisah dari donasi
          </p>
        </Card>

        <Card className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-ink-500">
            <span>Program Aktif &amp; Review</span>
            <FolderKanban className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="text-xl font-bold text-ink-900">
            {overview.counts.activePrograms} aktif
          </p>
          <Link
            href="/admin/program?status=PENDING"
            className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline"
          >
            <span>{overview.counts.pendingPrograms} menunggu review</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center justify-between text-xs text-ink-500">
            <span>Antrean Operasional</span>
            <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <div className="space-y-1 text-xs">
            <Link
              href="/admin/organizer?status=SUBMITTED"
              className="flex items-center justify-between text-ink-700 hover:text-primary"
            >
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Organizer tunggu verifikasi</span>
              </span>
              <span className="font-bold">{overview.counts.pendingOrganizers}</span>
            </Link>
            <Link
              href="/admin/pencairan?status=PENDING"
              className="flex items-center justify-between text-ink-700 hover:text-primary"
            >
              <span className="inline-flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pencairan menunggu</span>
              </span>
              <span className="font-bold">{overview.counts.pendingWithdrawals}</span>
            </Link>
            <Link
              href="/admin/doa?status=PENDING"
              className="flex items-center justify-between text-ink-700 hover:text-primary"
            >
              <span className="inline-flex items-center gap-1.5">
                <MessageSquareHeart className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Doa tunggu moderasi</span>
              </span>
              <span className="font-bold">{overview.counts.pendingPrayers}</span>
            </Link>
          </div>
        </Card>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink-900">KPI Kesehatan Platform (30 Hari Terakhir)</h2>
          {canViewFinance && (
            <Link
              href="/admin/rekonsiliasi"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Lihat Rekonsiliasi Webhook
            </Link>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="space-y-1">
            <div className="flex items-center justify-between text-xs text-ink-500">
              <span>Konversi Checkout (30h)</span>
              <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="text-xl font-bold text-ink-900">
              {overview.kpis.checkoutConversionRatePct}%
            </p>
            <p className="text-xs text-ink-500">
              {overview.kpis.paidCheckouts30d} dari {overview.kpis.totalCheckouts30d} transaksi PAID
            </p>
          </Card>

          <Card className="space-y-1">
            <div className="flex items-center justify-between text-xs text-ink-500">
              <span>Waktu Penyelesaian Bayar</span>
              <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="text-xl font-bold text-ink-900">
              {overview.kpis.medianPaymentMinutes !== null
                ? `${overview.kpis.medianPaymentMinutes} mnt`
                : "-"}
            </p>
            <p className="text-xs text-ink-500">
              {overview.kpis.avgPaymentMinutes !== null
                ? `Median (rata-rata ${overview.kpis.avgPaymentMinutes} mnt)`
                : "Belum ada transaksi lunas 30h"}
            </p>
          </Card>

          <Card className="space-y-1">
            <div className="flex items-center justify-between text-xs text-ink-500">
              <span>Cakupan Laporan Penyaluran</span>
              <FileCheck2 className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="text-xl font-bold text-ink-900">
              {overview.kpis.activeProgramsWithReportPct}%
            </p>
            <p className="text-xs text-ink-500">
              {overview.kpis.activeProgramsWithReportCount} dari {overview.counts.activePrograms} program aktif
            </p>
          </Card>

          <Card className="space-y-1">
            <div className="flex items-center justify-between text-xs text-ink-500">
              <span>Anomali / Ditolak Webhook</span>
              <ShieldAlert
                className={
                  overview.kpis.webhookAnomalyCount > 0
                    ? "h-4 w-4 text-amber-600"
                    : "h-4 w-4 text-primary"
                }
                aria-hidden="true"
              />
            </div>
            <p className="text-xl font-bold text-ink-900">
              {overview.kpis.webhookAnomalyCount} event
            </p>
            {canViewFinance ? (
              <Link
                href="/admin/rekonsiliasi"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>Tinjau anomali</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <p className="text-xs text-ink-500">Dipantau tim Finance</p>
            )}
          </Card>
        </div>
      </div>

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-ink-900">
              Tren 30 Hari Donasi Harian (PAID)
            </h3>
            <p className="text-xs text-ink-500">
              Dikelompokkan berdasarkan tanggal Asia/Jakarta (WIB).
            </p>
          </div>
        </div>
        <div className="flex h-32 items-end gap-1 overflow-x-auto rounded-lg border border-border-subtle bg-slate-50 p-3">
          {overview.dailyTrend.map((point) => {
            const numeric = Number(point.amount) || 0;
            const heightPct = numeric > 0 ? Math.max(8, Math.round((numeric / maxDaily) * 100)) : 4;
            return (
              <div
                key={point.dateKey}
                title={`${point.label}: ${formatRupiah(point.amount)} (${point.count} transaksi)`}
                className="flex min-w-[10px] flex-1 flex-col items-center justify-end gap-1"
              >
                <div
                  style={{ height: `${heightPct}%` }}
                  className={
                    numeric > 0
                      ? "w-full rounded-t bg-primary"
                      : "w-full rounded-t bg-slate-200"
                  }
                />
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink-900">5 Transaksi Terbaru</h3>
            <Link
              href="/admin/donasi"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Lihat semua
            </Link>
          </div>
          {overview.recentTransactions.length === 0 ? (
            <p className="text-xs text-ink-500">Belum ada transaksi tercatat.</p>
          ) : (
            <ul className="divide-y divide-border-subtle text-xs">
              {overview.recentTransactions.map((tx) => (
                <li key={`${tx.kind}-${tx.id}`} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <Link
                      href={
                        tx.kind === "DONATION"
                          ? `/admin/donasi/${tx.id}`
                          : `/admin/zakat/${tx.id}`
                      }
                      className="font-semibold text-ink-900 hover:text-primary"
                    >
                      {tx.orderId}
                    </Link>
                    <p className="truncate text-ink-500">
                      {tx.actorName} · {tx.subLabel}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold text-ink-900">
                      {formatRupiah(tx.amount)}
                    </p>
                    <StatusBadge status={tx.status} className="mt-0.5" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-3">
          <h3 className="text-sm font-bold text-ink-900">
            5 Antrean Review Terlama
          </h3>
          {overview.oldestReviewQueue.length === 0 ? (
            <p className="text-xs text-ink-500">
              Tidak ada antrean review yang menunggu saat ini.
            </p>
          ) : (
            <ul className="divide-y divide-border-subtle text-xs">
              {overview.oldestReviewQueue.map((item) => (
                <li key={`${item.kind}-${item.id}`} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <Link
                      href={item.href}
                      className="truncate font-semibold text-ink-900 hover:text-primary"
                    >
                      {item.title}
                    </Link>
                    <p className="truncate text-ink-500">{item.subtitle}</p>
                  </div>
                  <span className="shrink-0 text-ink-500">
                    {formatDate(item.createdAt, "short")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-ink-900">
              Program Aktif Stagnan (&gt; 30 Hari Tanpa Transaksi/Update)
            </h3>
            <p className="text-xs text-ink-500">
              Membantu tim verifikator dan lembaga menindaklanjuti program yang belum bergerak.
            </p>
          </div>
          <Link
            href="/admin/program?status=ACTIVE"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Kelola Program
          </Link>
        </div>
        {overview.kpis.stagnantPrograms.length === 0 ? (
          <p className="text-xs text-ink-500">
            Seluruh program aktif memiliki transaksi atau kabar terbaru dalam 30 hari terakhir.
          </p>
        ) : (
          <ul className="divide-y divide-border-subtle text-xs">
            {overview.kpis.stagnantPrograms.map((prog) => (
              <li key={prog.id} className="flex items-center justify-between gap-3 py-2">
                <Link
                  href={`/admin/program/${prog.id}`}
                  className="font-semibold text-ink-900 hover:text-primary"
                >
                  {prog.title}
                </Link>
                <span className="shrink-0 text-ink-500">
                  Dibuat {formatDate(prog.createdAt, "short")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
