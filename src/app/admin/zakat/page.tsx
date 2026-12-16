import type { Metadata } from "next";
import Link from "next/link";
import { DonationStatus, FidyahKafaratType, ZakatType } from "@prisma/client";
import { Calculator, Download } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { Card } from "@/components/ui/card";
import {
  FIDYAH_KAFARAT_LABELS,
  ZAKAT_TAB_SHORT_LABELS,
  ZAKAT_TYPE_LABELS,
} from "@/config/zakat";
import {
  listAdminFidyahTransactions,
  listAdminZakatTransactions,
} from "@/features/admin/services/list-transactions";
import { getZakatAsnafSummary } from "@/features/ledger/services/get-public-transparency";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Transaksi Zakat | Admin",
};

type ZakatRow = Awaited<ReturnType<typeof listAdminZakatTransactions>>["items"][number];
type FidyahRow = Awaited<ReturnType<typeof listAdminFidyahTransactions>>["items"][number];

const STATUS_OPTIONS = [
  { value: "", label: "Semua Status" },
  ...Object.values(DonationStatus).map((s) => ({ value: s, label: s })),
];

const ZAKAT_TYPE_OPTIONS = [
  { value: "", label: "Semua Jenis" },
  ...Object.values(ZakatType).map((t) => ({
    value: t,
    label: ZAKAT_TAB_SHORT_LABELS[t],
  })),
];

export default async function AdminZakatPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/zakat", "FINANCE_VIEW");
  const raw = await searchParams;
  const activeTab = raw.tab === "fidyah" ? "fidyah" : "zakat";
  const q = typeof raw.q === "string" ? raw.q : undefined;
  const statusRaw = typeof raw.status === "string" ? raw.status : undefined;
  const status =
    statusRaw && Object.values(DonationStatus).includes(statusRaw as DonationStatus)
      ? (statusRaw as DonationStatus)
      : undefined;
  const fidyahTypeRaw = typeof raw.fidyahType === "string" ? raw.fidyahType : undefined;
  const fidyahType =
    fidyahTypeRaw &&
    Object.values(FidyahKafaratType).includes(fidyahTypeRaw as FidyahKafaratType)
      ? (fidyahTypeRaw as FidyahKafaratType)
      : undefined;
  const zakatRaw = typeof raw.zakatType === "string" ? raw.zakatType : undefined;
  const zakatType =
    zakatRaw && Object.values(ZakatType).includes(zakatRaw as ZakatType)
      ? (zakatRaw as ZakatType)
      : undefined;
  const donorType = raw.donorType === "guest" || raw.donorType === "user" ? raw.donorType : undefined;
  const anonymous = raw.anonymous === "yes" || raw.anonymous === "no" ? raw.anonymous : undefined;
  const dateFrom = typeof raw.dateFrom === "string" && raw.dateFrom ? raw.dateFrom : undefined;
  const dateTo = typeof raw.dateTo === "string" && raw.dateTo ? raw.dateTo : undefined;
  const page = Math.max(1, Number(typeof raw.page === "string" ? raw.page : 1) || 1);

  if (activeTab === "fidyah") {
    const fidyahData = await listAdminFidyahTransactions({
      q,
      status,
      type: fidyahType,
      page,
    });
    const fidyahColumns: DataTableColumn<FidyahRow>[] = [
      {
        key: "orderId",
        header: "Order ID",
        render: (row) => (
          <div>
            <Link
              href={`/zakat/status/${encodeURIComponent(row.orderId)}`}
              className="font-semibold text-primary hover:underline"
            >
              {row.orderId}
            </Link>
            <p className="text-xs text-ink-500">
              {FIDYAH_KAFARAT_LABELS[row.type]}
            </p>
          </div>
        ),
      },
      {
        key: "payer",
        header: "Penunai",
        render: (row) => (
          <span className="font-medium text-ink-900">
            {row.payerName}
            {row.isAnonymous ? " (Anonim)" : ""}
          </span>
        ),
      },
      {
        key: "amount",
        header: "Nominal",
        align: "right",
        render: (row) => (
          <span className="font-semibold text-ink-900">{formatRupiah(row.amount)}</span>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (row) => <StatusBadge status={row.status} />,
      },
      {
        key: "createdAt",
        header: "Waktu",
        render: (row) => (
          <span className="text-xs text-ink-500">
            {formatDate(row.paidAt ?? row.createdAt, "datetime")}
          </span>
        ),
      },
    ];

    return (
      <div className="space-y-4">
        <PageHeader
          title="Transaksi Fidyah & Kafarat"
          description="Pos dana terpisah dari zakat dan donasi umum, khusus penyaluran fakir miskin."
          actions={
            <Link
              href="/admin/zakat/konfigurasi"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              <span>Konfigurasi Tarif</span>
            </Link>
          }
        />

        <div className="flex gap-2">
          <Link
            href="/admin/zakat"
            className="inline-flex min-h-10 items-center rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
          >
            Zakat
          </Link>
          <Link
            href="/admin/zakat?tab=fidyah"
            className="inline-flex min-h-10 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-white"
          >
            Fidyah &amp; Kafarat
          </Link>
        </div>

        <FilterBar
          actionPath="/admin/zakat"
          hiddenFields={{ tab: "fidyah" }}
          searchValue={q}
          searchPlaceholder="Cari Order ID atau nama penunai..."
          resetHref="/admin/zakat?tab=fidyah"
          selects={[
            { name: "status", label: "Status", value: status ?? "", options: STATUS_OPTIONS },
            {
              name: "fidyahType",
              label: "Jenis",
              value: fidyahType ?? "",
              options: [
                { value: "", label: "Semua Jenis" },
                { value: FidyahKafaratType.FIDYAH, label: "Fidyah" },
                { value: FidyahKafaratType.KAFARAT, label: "Kafarat" },
              ],
            },
          ]}
        />

        <DataTable
          columns={fidyahColumns}
          rows={fidyahData.items}
          rowKey={(row) => row.id}
          basePath="/admin/zakat"
          queryParams={{ tab: "fidyah", q, status, fidyahType }}
          page={fidyahData.page}
          totalPages={fidyahData.totalPages}
          totalItems={fidyahData.total}
        />
      </div>
    );
  }

  const [data, asnafBreakdown] = await Promise.all([
    listAdminZakatTransactions({
      q,
      status,
      zakatType,
      donorType,
      anonymous,
      dateFrom,
      dateTo,
      page,
    }),
    getZakatAsnafSummary(),
  ]);

  const exportParams = new URLSearchParams({ type: "zakat" });
  if (q) exportParams.set("q", q);
  if (status) exportParams.set("status", status);
  if (zakatType) exportParams.set("zakatType", zakatType);
  if (donorType) exportParams.set("donorType", donorType);
  if (anonymous) exportParams.set("anonymous", anonymous);
  if (dateFrom) exportParams.set("dateFrom", dateFrom);
  if (dateTo) exportParams.set("dateTo", dateTo);

  const columns: DataTableColumn<ZakatRow>[] = [
    {
      key: "orderId",
      header: "Order ID",
      render: (row) => (
        <div>
          <Link
            href={`/admin/zakat/${row.id}`}
            className="font-semibold text-primary hover:underline"
          >
            {row.orderId}
          </Link>
          <p className="text-xs text-ink-500">
            {ZAKAT_TYPE_LABELS[row.zakatType]}
          </p>
        </div>
      ),
    },
    {
      key: "muzakki",
      header: "Muzakki",
      render: (row) => (
        <span className="font-medium text-ink-900">
          {row.muzakkiName}
          {row.isAnonymous ? " (Anonim)" : ""}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Nominal",
      align: "right",
      render: (row) => (
        <span className="font-semibold text-ink-900">{formatRupiah(row.amount)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "createdAt",
      header: "Waktu",
      render: (row) => (
        <span className="text-xs text-ink-500">
          {formatDate(row.paidAt ?? row.createdAt, "datetime")}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Transaksi Zakat"
        description="Laporan dan rekonsiliasi transaksi zakat (terpisah dari donasi)."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/zakat/konfigurasi"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              <span>Konfigurasi Nisab</span>
            </Link>
            <a
              href={`/api/admin/transactions/export?${exportParams.toString()}`}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Ekspor CSV</span>
            </a>
          </div>
        }
      />

      <div className="flex gap-2">
        <Link
          href="/admin/zakat"
          className="inline-flex min-h-10 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-white"
        >
          Zakat
        </Link>
        <Link
          href="/admin/zakat?tab=fidyah"
          className="inline-flex min-h-10 items-center rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
        >
          Fidyah &amp; Kafarat
        </Link>
      </div>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-ink-900">
            Ringkasan Penyaluran Zakat (8 Asnaf)
          </h3>
          <Link
            href="/admin/penyaluran"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Catat Penyaluran →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {asnafBreakdown.map((item) => (
            <div
              key={item.asnaf}
              className="rounded-lg border border-border-subtle bg-slate-50 p-2.5 text-xs"
            >
              <p className="font-semibold text-ink-900">{item.label}</p>
              <p className="mt-0.5 font-bold text-primary">
                {formatRupiah(item.distributedAmount)}
              </p>
              <p className="text-[11px] text-ink-500">
                {item.percentage}%
                {item.beneficiaryCount > 0
                  ? ` · ${item.beneficiaryCount.toLocaleString("id-ID")} penerima`
                  : ""}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <FilterBar
        actionPath="/admin/zakat"
        searchValue={q}
        searchPlaceholder="Cari Order ID atau nama muzakki..."
        resetHref="/admin/zakat"
        selects={[
          { name: "status", label: "Status", value: status ?? "", options: STATUS_OPTIONS },
          { name: "zakatType", label: "Jenis", value: zakatType ?? "", options: ZAKAT_TYPE_OPTIONS },
          {
            name: "donorType",
            label: "Tipe",
            value: donorType ?? "",
            options: [
              { value: "", label: "Semua" },
              { value: "guest", label: "Guest" },
              { value: "user", label: "Terdaftar" },
            ],
          },
        ]}
        dates={[
          { name: "dateFrom", label: "Dari", value: dateFrom },
          { name: "dateTo", label: "Sampai", value: dateTo },
        ]}
      />

      <DataTable
        columns={columns}
        rows={data.items}
        rowKey={(row) => row.id}
        basePath="/admin/zakat"
        queryParams={{ q, status, zakatType, donorType, anonymous, dateFrom, dateTo }}
        page={data.page}
        totalPages={data.totalPages}
        totalItems={data.total}
      />
    </div>
  );
}
