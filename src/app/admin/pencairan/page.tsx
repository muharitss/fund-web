import type { Metadata } from "next";
import Link from "next/link";
import { WithdrawalStatus } from "@prisma/client";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { WithdrawalProofModalButton } from "@/components/admin/withdrawal-proof-modal-button";
import { listAdminWithdrawals } from "@/features/withdrawals/services/list-withdrawals";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { isCloudinaryConfigured } from "@/lib/cloudinary/upload";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pencairan Dana | Admin",
};

type WithdrawalRow = Awaited<ReturnType<typeof listAdminWithdrawals>>["items"][number];

export default async function AdminWithdrawalsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/pencairan", "FINANCE_VIEW");
  const raw = await searchParams;
  const q = typeof raw.q === "string" ? raw.q : undefined;
  const statusRaw = typeof raw.status === "string" ? raw.status : undefined;
  const status =
    statusRaw && Object.values(WithdrawalStatus).includes(statusRaw as WithdrawalStatus)
      ? (statusRaw as WithdrawalStatus)
      : undefined;
  const page = Math.max(1, Number(typeof raw.page === "string" ? raw.page : 1) || 1);

  const data = await listAdminWithdrawals({ q, status, page });
  const cloudinaryEnabled = isCloudinaryConfigured();

  const columns: DataTableColumn<WithdrawalRow>[] = [
    {
      key: "program",
      header: "Program & Organizer",
      render: (row) => (
        <div>
          <Link
            href={`/admin/pencairan/${row.id}`}
            className="font-semibold text-ink-900 hover:text-primary"
          >
            {row.program.title}
          </Link>
          <p className="text-xs text-ink-500">{row.organizer.name}</p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Nominal",
      align: "right",
      render: (row) => (
        <span className="font-semibold text-primary">{formatRupiah(row.amount)}</span>
      ),
    },
    {
      key: "bank",
      header: "Rekening Tujuan",
      render: (row) => (
        <span className="text-xs text-ink-700">
          {row.bankName} · {row.maskedAccountNumber}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "createdAt",
      header: "Diajukan",
      render: (row) => (
        <span className="text-xs text-ink-500">{formatDate(row.createdAt, "short")}</span>
      ),
    },
    {
      key: "action",
      header: "Aksi",
      render: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          {row.hasProof && cloudinaryEnabled && (
            <WithdrawalProofModalButton
              withdrawalId={row.id}
              label="Bukti"
              title={`Bukti Transfer · ${row.program.title}`}
              variant="outline"
              className="min-h-9 rounded-lg px-2.5"
            />
          )}
          <Link
            href={`/admin/pencairan/${row.id}`}
            className="inline-flex min-h-9 items-center rounded-lg border border-border-subtle px-3 text-xs font-semibold text-ink-900 hover:bg-slate-100"
          >
            Tinjau
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Manajemen Pencairan Dana"
        description="Tinjau pengajuan pencairan organizer, lakukan transfer manual, dan unggah bukti privat."
      />

      <FilterBar
        actionPath="/admin/pencairan"
        searchValue={q}
        searchPlaceholder="Cari program, organizer, atau referensi transfer..."
        resetHref="/admin/pencairan"
        selects={[
          {
            name: "status",
            label: "Status",
            value: status ?? "",
            options: [
              { value: "", label: "Semua Status" },
              ...Object.values(WithdrawalStatus).map((s) => ({ value: s, label: s })),
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        rows={data.items}
        rowKey={(row) => row.id}
        basePath="/admin/pencairan"
        queryParams={{ q, status }}
        page={data.page}
        totalPages={data.totalPages}
        totalItems={data.total}
      />
    </div>
  );
}
