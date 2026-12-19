import type { Metadata } from "next";
import Link from "next/link";
import { ProgramStatus } from "@prisma/client";
import { Star } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { PageHeader } from "@/components/admin/page-header";
import { CampaignTagManager } from "@/components/admin/program-curation-panel";
import { StatusBadge } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { listCampaignTags } from "@/features/programs/services/curate-program";
import { listAdminPrograms } from "@/features/programs/services/admin-program-queries";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kelola Program | Admin",
};

type ProgramRow = Awaited<ReturnType<typeof listAdminPrograms>>["items"][number];

const STATUS_OPTIONS = [
  { value: "", label: "Semua Status" },
  { value: ProgramStatus.PENDING, label: "Menunggu Review" },
  { value: ProgramStatus.APPROVED, label: "Disetujui" },
  { value: ProgramStatus.ACTIVE, label: "Aktif" },
  { value: ProgramStatus.SUSPENDED, label: "Ditangguhkan" },
  { value: ProgramStatus.COMPLETED, label: "Selesai" },
  { value: ProgramStatus.REJECTED, label: "Ditolak" },
  { value: ProgramStatus.DRAFT, label: "Draft" },
];

export default async function AdminProgramListPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/program", "VERIFIER_MANAGE");
  const raw = await searchParams;
  const q = typeof raw.q === "string" ? raw.q : undefined;
  const statusRaw = typeof raw.status === "string" ? raw.status : undefined;
  const status =
    statusRaw && Object.values(ProgramStatus).includes(statusRaw as ProgramStatus)
      ? (statusRaw as ProgramStatus)
      : undefined;
  const categoryId = typeof raw.categoryId === "string" && raw.categoryId ? raw.categoryId : undefined;
  const organizerId = typeof raw.organizerId === "string" && raw.organizerId ? raw.organizerId : undefined;
  const page = Math.max(1, Number(typeof raw.page === "string" ? raw.page : 1) || 1);

  const [data, tags] = await Promise.all([
    listAdminPrograms({
      q,
      status,
      categoryId,
      organizerId,
      page,
    }),
    listCampaignTags(false),
  ]);

  const columns: DataTableColumn<ProgramRow>[] = [
    {
      key: "title",
      header: "Program",
      render: (row) => (
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={`/admin/program/${row.id}`}
              className="font-semibold text-ink-900 hover:text-primary"
            >
              {row.title}
            </Link>
            {row.isFeatured && (
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-label="Unggulan" />
            )}
            {row.isUrgent && <Badge variant="danger">Mendesak</Badge>}
            {row.heroOrder !== null && (
              <Badge variant="primary">Hero #{row.heroOrder}</Badge>
            )}
          </div>
          <p className="text-xs text-ink-500">
            {row.category.name} ·{" "}
            {row.organizer ? (
              <Link
                href={`/admin/organizer/${row.organizer.id}`}
                className="font-medium text-primary hover:underline"
              >
                {row.organizer.name}
              </Link>
            ) : (
              "Platform"
            )}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "progress",
      header: "Terkumpul / Target",
      align: "right",
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-primary">{formatRupiah(row.collectedAmount)}</p>
          <p className="text-ink-500">dari {formatRupiah(row.targetAmount)}</p>
        </div>
      ),
    },
    {
      key: "createdAt",
      header: "Dibuat",
      render: (row) => (
        <span className="text-xs text-ink-500">{formatDate(row.createdAt, "short")}</span>
      ),
    },
    {
      key: "action",
      header: "Aksi",
      render: (row) => (
        <Link
          href={`/admin/program/${row.id}`}
          className="inline-flex min-h-9 items-center rounded-lg border border-border-subtle px-3 text-xs font-semibold text-ink-900 hover:bg-slate-100"
        >
          Kelola
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Manajemen Program"
        description="Tinjau pengajuan, atur status program, dan moderasi kabar program."
      />

      <CampaignTagManager tags={tags} />

      <FilterBar
        actionPath="/admin/program"
        searchValue={q}
        searchPlaceholder="Cari judul, slug, atau nama organizer..."
        resetHref="/admin/program"
        selects={[
          {
            name: "status",
            label: "Status",
            value: status ?? "",
            options: STATUS_OPTIONS,
          },
          {
            name: "categoryId",
            label: "Kategori",
            value: categoryId ?? "",
            options: [
              { value: "", label: "Semua Kategori" },
              ...data.categories.map((c) => ({ value: c.id, label: c.name })),
            ],
          },
          {
            name: "organizerId",
            label: "Organizer",
            value: organizerId ?? "",
            options: [
              { value: "", label: "Semua Organizer" },
              ...data.organizers.map((o) => ({ value: o.id, label: o.name })),
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        rows={data.items}
        rowKey={(row) => row.id}
        basePath="/admin/program"
        queryParams={{ q, status, categoryId, organizerId }}
        page={data.page}
        totalPages={data.totalPages}
        totalItems={data.total}
      />
    </div>
  );
}
