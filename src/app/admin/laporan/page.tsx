import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileSpreadsheet, Info } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Card } from "@/components/ui/card";
import {
  getPeriodicFinanceReport,
  type FundCashflowSummary,
} from "@/features/ledger/services/get-periodic-finance-report";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { formatRupiah } from "@/lib/utils/format";
import {
  getDefaultJakartaMonthRange,
  periodicReportFilterSchema,
  type PeriodicReportTab,
} from "@/lib/validations/admin-report";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Laporan Keuangan Periodik | Admin",
};

function CashflowSummaryPanel({
  title,
  subtitle,
  summary,
}: {
  title: string;
  subtitle: string;
  summary: FundCashflowSummary;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="space-y-1">
          <p className="text-xs text-ink-500">Saldo Awal Periode</p>
          <p className="text-base font-bold text-ink-900">
            {formatRupiah(summary.openingBalance)}
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-500">Total Masuk</p>
          <p className="text-base font-bold text-primary">
            {formatRupiah(summary.inflow)}
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-500">Koreksi &amp; Refund</p>
          <p className="text-base font-bold text-ink-900">
            {formatRupiah(summary.adjustmentsAndRefunds)}
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-500">Pencairan Keluar</p>
          <p className="text-base font-bold text-amber-700">
            {formatRupiah(summary.outflow)}
          </p>
        </Card>
        <Card className="space-y-1 border-emerald-200 bg-primary-soft/40">
          <p className="text-xs font-semibold text-primary-hover">
            Saldo Akhir Periode
          </p>
          <p className="text-base font-bold text-primary-hover">
            {formatRupiah(summary.closingBalance)}
          </p>
        </Card>
      </div>

      <Card className="space-y-3">
        <div>
          <h3 className="text-sm font-bold text-ink-900">{title}</h3>
          <p className="text-xs text-ink-500">{subtitle}</p>
        </div>

        {summary.monthly.length === 0 ? (
          <p className="text-xs text-ink-500">
            Tidak ada mutasi buku besar pada rentang tanggal ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="border-b border-border-subtle bg-slate-50 text-ink-500">
                <tr>
                  <th className="px-3 py-2 font-semibold">Bulan (WIB)</th>
                  <th className="px-3 py-2 font-semibold">Masuk</th>
                  <th className="px-3 py-2 font-semibold">Koreksi &amp; Refund</th>
                  <th className="px-3 py-2 font-semibold">Pencairan Keluar</th>
                  <th className="px-3 py-2 font-semibold">Mutasi Bersih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {summary.monthly.map((m) => (
                  <tr key={m.monthKey}>
                    <td className="px-3 py-2 font-semibold text-ink-900">
                      {m.monthKey}
                    </td>
                    <td className="px-3 py-2 text-emerald-700">
                      {formatRupiah(m.inflow)}
                    </td>
                    <td className="px-3 py-2 text-ink-700">
                      {formatRupiah(m.adjustmentsAndRefunds)}
                    </td>
                    <td className="px-3 py-2 text-amber-700">
                      {formatRupiah(m.outflow)}
                    </td>
                    <td className="px-3 py-2 font-semibold text-ink-900">
                      {formatRupiah(m.netChange)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export default async function AdminFinanceReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireAdminPagePermission("/admin/laporan", "FINANCE_VIEW");
  const canExport = hasAdminPermission(actor, "FINANCE_MANAGE");
  const raw = await searchParams;
  const defaults = getDefaultJakartaMonthRange();

  const parsed = periodicReportFilterSchema.safeParse({
    dateFrom: typeof raw.dateFrom === "string" && raw.dateFrom ? raw.dateFrom : defaults.dateFrom,
    dateTo: typeof raw.dateTo === "string" && raw.dateTo ? raw.dateTo : defaults.dateTo,
    categoryId: typeof raw.categoryId === "string" && raw.categoryId ? raw.categoryId : undefined,
    organizerId: typeof raw.organizerId === "string" && raw.organizerId ? raw.organizerId : undefined,
    tab: typeof raw.tab === "string" ? raw.tab : "donation",
    format: "csv",
  });

  const activeTab: PeriodicReportTab = parsed.success ? parsed.data.tab : "donation";
  const report = await getPeriodicFinanceReport(
    parsed.success ? parsed.data : defaults,
  );

  const queryBase = new URLSearchParams({
    dateFrom: report.dateFrom,
    dateTo: report.dateTo,
    ...(report.categoryId ? { categoryId: report.categoryId } : {}),
    ...(report.organizerId ? { organizerId: report.organizerId } : {}),
  });

  const tabs: Array<{ id: PeriodicReportTab; label: string }> = [
    { id: "donation", label: "Arus Kas Donasi" },
    { id: "zakat", label: "Arus Kas Zakat" },
    { id: "program", label: "Rekap per Program / Organizer" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan Keuangan Periodik"
        description="Audit internal arus kas berdasarkan FinancialLedger. Dana Donasi Umum dan Dana Zakat selalu dipisahkan."
        actions={
          canExport ? (
            <div className="flex flex-wrap gap-2">
              <a
                href={`/api/admin/reports/export?${queryBase.toString()}&format=csv`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-900 hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Ekspor CSV</span>
              </a>
              <a
                href={`/api/admin/reports/export?${queryBase.toString()}&format=pdf`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Ekspor PDF</span>
              </a>
            </div>
          ) : null
        }
      />

      <Card className="flex items-start gap-2.5 border-slate-200 bg-slate-50 text-xs text-ink-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          Angka saldo pada halaman ini merupakan <strong>saldo pencatatan internal</strong> dari{" "}
          <code>FinancialLedger</code> (bukan saldo rekening bank real-time). Filter tanggal
          menggunakan batas hari <code>Asia/Jakarta (WIB)</code> yang dikonversi ke UTC.
        </p>
      </Card>

      <Card>
        <form
          method="get"
          action="/admin/laporan"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <input type="hidden" name="tab" value={activeTab} />
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-ink-700">Tanggal Mulai (WIB)</span>
            <input
              type="date"
              name="dateFrom"
              defaultValue={report.dateFrom}
              className="w-full rounded-lg border border-border-subtle bg-white px-3 py-2 text-xs text-ink-900"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-ink-700">Tanggal Akhir (WIB)</span>
            <input
              type="date"
              name="dateTo"
              defaultValue={report.dateTo}
              className="w-full rounded-lg border border-border-subtle bg-white px-3 py-2 text-xs text-ink-900"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-ink-700">Kategori Program</span>
            <select
              name="categoryId"
              defaultValue={report.categoryId ?? ""}
              className="w-full rounded-lg border border-border-subtle bg-white px-3 py-2 text-xs text-ink-900"
            >
              <option value="">Semua Kategori</option>
              {report.filterOptions.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-ink-700">Organizer</span>
            <select
              name="organizerId"
              defaultValue={report.organizerId ?? ""}
              className="w-full rounded-lg border border-border-subtle bg-white px-3 py-2 text-xs text-ink-900"
            >
              <option value="">Semua Organizer</option>
              {report.filterOptions.organizers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              Terapkan
            </button>
            <Link
              href="/admin/laporan"
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
            >
              Reset
            </Link>
          </div>
        </form>
      </Card>

      <div className="flex flex-wrap gap-2 border-b border-border-subtle pb-3">
        {tabs.map((tab) => {
          const params = new URLSearchParams(queryBase);
          params.set("tab", tab.id);
          const isSelected = activeTab === tab.id;
          return (
            <Link
              key={tab.id}
              href={`/admin/laporan?${params.toString()}`}
              className={`inline-flex min-h-10 items-center rounded-lg px-4 text-xs font-semibold transition-colors ${
                isSelected
                  ? "bg-primary text-white"
                  : "border border-border-subtle bg-white text-ink-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {activeTab === "donation" && (
        <CashflowSummaryPanel
          title="Arus Kas Donasi Umum, Sedekah & Wakaf"
          subtitle="Entri DONATION_IN, koreksi/refund, dan pencairan WITHDRAWAL_OUT untuk dana non-zakat."
          summary={report.donationCashflow}
        />
      )}

      {activeTab === "zakat" && (
        <CashflowSummaryPanel
          title="Arus Kas Zakat (Terpisah)"
          subtitle="Entri ZAKAT_IN, koreksi/refund, dan pencairan WITHDRAWAL_OUT khusus dana zakat."
          summary={report.zakatCashflow}
        />
      )}

      {activeTab === "program" && (
        <Card className="space-y-3">
          <div>
            <h3 className="text-sm font-bold text-ink-900">
              Rekapitulasi per Program &amp; Organizer
            </h3>
            <p className="text-xs text-ink-500">
              Ringkasan transaksi PAID, pencairan PAID, dan penyaluran pada periode{" "}
              {report.dateFrom} s.d. {report.dateTo} (WIB).
            </p>
          </div>
          {report.programRecaps.length === 0 ? (
            <p className="text-xs text-ink-500">
              Tidak ada program yang cocok dengan filter yang dipilih.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-border-subtle bg-slate-50 text-ink-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Program</th>
                    <th className="px-3 py-2 font-semibold">Kategori</th>
                    <th className="px-3 py-2 font-semibold">Organizer</th>
                    <th className="px-3 py-2 font-semibold">Donasi PAID</th>
                    <th className="px-3 py-2 font-semibold">Pencairan PAID</th>
                    <th className="px-3 py-2 font-semibold">Penyaluran</th>
                    <th className="px-3 py-2 font-semibold">Saldo Ledger</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {report.programRecaps.map((row) => (
                    <tr key={row.programId} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2">
                        <Link
                          href={`/admin/program/${row.programId}`}
                          className="font-semibold text-ink-900 hover:text-primary"
                        >
                          {row.programTitle}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-ink-700">{row.categoryName}</td>
                      <td className="px-3 py-2 text-ink-700">{row.organizerName}</td>
                      <td className="px-3 py-2 font-medium text-primary">
                        {formatRupiah(row.paidDonations)}{" "}
                        <span className="text-ink-500">({row.paidDonationCount}x)</span>
                      </td>
                      <td className="px-3 py-2 text-amber-700">
                        {formatRupiah(row.withdrawalsPaid)}
                      </td>
                      <td className="px-3 py-2 text-ink-700">
                        {formatRupiah(row.distributionsRecorded)}
                      </td>
                      <td className="px-3 py-2 font-semibold text-ink-900">
                        {formatRupiah(row.internalBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
