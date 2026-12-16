import type { Metadata } from "next";
import Link from "next/link";
import { DonationStatus } from "@prisma/client";
import { Download } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { listAdminDonations } from "@/features/admin/services/list-transactions";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Transaksi Donasi | Admin",
};

type DonationRow = Awaited<ReturnType<typeof listAdminDonations>>["items"][number];

const STATUS_OPTIONS = [
  { value: "", label: "Semua Status" },
  ...Object.values(DonationStatus).map((s) => ({ value: s, label: s })),
];

export default async function AdminDonationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/donasi", "FINANCE_VIEW");
  const raw = await searchParams;
  const q = typeof raw.q === "string" ? raw.q : undefined;
  const statusRaw = typeof raw.status === "string" ? raw.status : undefined;
  const status =
    statusRaw && Object.values(DonationStatus).includes(statusRaw as DonationStatus)
      ? (statusRaw as DonationStatus)
      : undefined;
  const programId = typeof raw.programId === "string" && raw.programId ? raw.programId : undefined;
  const donorType = raw.donorType === "guest" || raw.donorType === "user" ? raw.donorType : undefined;
  const anonymous = raw.anonymous === "yes" || raw.anonymous === "no" ? raw.anonymous : undefined;
  const dateFrom = typeof raw.dateFrom === "string" && raw.dateFrom ? raw.dateFrom : undefined;
  const dateTo = typeof raw.dateTo === "string" && raw.dateTo ? raw.dateTo : undefined;
  const page = Math.max(1, Number(typeof raw.page === "string" ? raw.page : 1) || 1);

  const data = await listAdminDonations({
    q,
    status,
    programId,
    donorType,
    anonymous,
    dateFrom,
    dateTo,
    page,
  });

  const exportParams = new URLSearchParams({ type: "donation" });
  if (q) exportParams.set("q", q);
  if (status) exportParams.set("status", status);
  if (programId) exportParams.set("programId", programId);
  if (dateFrom) exportParams.set("dateFrom", dateFrom);
  if (dateTo) exportParams.set("dateTo", dateTo);

  const columns: DataTableColumn<DonationRow>[] = [
    {
      key: "orderId",
      header: "Order ID",
      render: (row) => (
        <div className="space-y-0.5">
          <Link
            href={`/admin/donasi/${row.id}`}
            className="font-semibold text-primary hover:underline"
          >
            {row.orderId}
          </Link>
          <p className="text-xs text-ink-500">
            {row.userId ? "User" : "Guest"} · {row.payment?.paymentType ?? "-"}
          </p>
        </div>
      ),
    },
    {
      key: "donor",
      header: "Donatur & Program",
      render: (row) => (
        <div className="space-y-0.5">
          <p className="font-medium text-ink-900">
            {row.donorName}
            {row.isAnonymous ? " (Anonim)" : ""}
          </p>
          <p className="line-clamp-1 text-xs text-ink-500">{row.program.title}</p>
        </div>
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
        title="Transaksi Donasi"
        description="Pantau donasi program, webhook pembayaran, rekonsiliasi, dan entri adjustment."
        actions={
          <a
            href={`/api/admin/transactions/export?${exportParams.toString()}`}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </a>
        }
      />

      <FilterBar
        actionPath="/admin/donasi"
        searchValue={q}
        searchPlaceholder="Cari Order ID atau nama donatur..."
        resetHref="/admin/donasi"
        selects={[
          { name: "status", label: "Status", value: status ?? "", options: STATUS_OPTIONS },
          {
            name: "programId",
            label: "Program",
            value: programId ?? "",
            options: [
              { value: "", label: "Semua Program" },
              ...data.programs.map((p) => ({ value: p.id, label: p.title })),
            ],
          },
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
          {
            name: "anonymous",
            label: "Anonim",
            value: anonymous ?? "",
            options: [
              { value: "", label: "Semua" },
              { value: "yes", label: "Ya" },
              { value: "no", label: "Tidak" },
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
        basePath="/admin/donasi"
        queryParams={{ q, status, programId, donorType, anonymous, dateFrom, dateTo }}
        page={data.page}
        totalPages={data.totalPages}
        totalItems={data.total}
      />
    </div>
  );
}
