import type { Metadata } from "next";
import Link from "next/link";
import { AuditActorType } from "@prisma/client";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { PageHeader } from "@/components/admin/page-header";
import { Card } from "@/components/ui/card";
import { listAuditLogs } from "@/features/audit/services/list-audit-logs";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { formatDate } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Audit Log | Admin",
};

type AuditRow = Awaited<ReturnType<typeof listAuditLogs>>["items"][number];

const ENTITY_TYPES = [
  "Program",
  "ProgramUpdate",
  "Donation",
  "ZakatTransaction",
  "PaymentTransaction",
  "ZakatCalculationConfig",
  "User",
  "OrganizerProfile",
  "VerificationDocument",
  "FundraiserApplication",
  "Withdrawal",
  "Distribution",
  "DistributionReport",
  "Article",
  "ArticleCategory",
  "DonationPrayer",
  "AIKnowledgeBase",
  "AIFAQ",
  "SiteSetting",
];

export default async function AdminAuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/audit-log", "AUDIT_VIEW");
  const raw = await searchParams;
  const entityId = typeof raw.q === "string" ? raw.q : undefined;
  const actorId = typeof raw.actorId === "string" && raw.actorId ? raw.actorId : undefined;
  const actorTypeRaw = typeof raw.actorType === "string" ? raw.actorType : undefined;
  const actorType =
    actorTypeRaw && Object.values(AuditActorType).includes(actorTypeRaw as AuditActorType)
      ? (actorTypeRaw as AuditActorType)
      : undefined;
  const action = typeof raw.action === "string" && raw.action ? raw.action : undefined;
  const entityType =
    typeof raw.entityType === "string" && raw.entityType ? raw.entityType : undefined;
  const dateFrom = typeof raw.dateFrom === "string" && raw.dateFrom ? raw.dateFrom : undefined;
  const dateTo = typeof raw.dateTo === "string" && raw.dateTo ? raw.dateTo : undefined;
  const page = Math.max(1, Number(typeof raw.page === "string" ? raw.page : 1) || 1);

  const data = await listAuditLogs({
    actorId,
    actorType,
    action,
    entityType,
    entityId,
    dateFrom,
    dateTo,
    page,
  });

  const columns: DataTableColumn<AuditRow>[] = [
    {
      key: "createdAt",
      header: "Waktu",
      render: (row) => (
        <span className="text-xs text-ink-500">
          {formatDate(row.createdAt, "datetime")}
        </span>
      ),
    },
    {
      key: "action",
      header: "Aksi",
      render: (row) => (
        <Link
          href={`/admin/audit-log/${row.id}`}
          className="font-mono text-xs font-semibold text-primary hover:underline"
        >
          {row.action}
        </Link>
      ),
    },
    {
      key: "entity",
      header: "Entitas",
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-ink-900">{row.entityType}</p>
          <p className="font-mono text-ink-500">{row.entityId}</p>
        </div>
      ),
    },
    {
      key: "actor",
      header: "Aktor",
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-ink-900">
            {row.actor ? (row.actor.name ?? row.actor.email) : row.actorType}
          </p>
          <p className="text-ink-500">
            {row.actorType}
            {row.ip ? ` · ${row.ip}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "detail",
      header: "Detail",
      render: (row) => (
        <Link
          href={`/admin/audit-log/${row.id}`}
          className="inline-flex min-h-8 items-center rounded border border-border-subtle px-2.5 text-xs font-semibold text-ink-900 hover:bg-slate-50"
        >
          Lihat Diff
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Audit Log Sistem"
        description="Catatan aktivitas penting bersifat immutable (append-only) dan otomatis menyamarkan field sensitif."
      />

      <Card className="bg-slate-50 p-3 text-xs text-ink-700">
        <strong>Kebijakan Retensi &amp; Imutabilitas:</strong> Log audit tidak
        dapat diubah atau dihapus melalui aplikasi. Log keuangan disimpan tanpa
        batas waktu sampai kebijakan retensi resmi lembaga ditetapkan.
      </Card>

      <FilterBar
        actionPath="/admin/audit-log"
        searchValue={entityId}
        searchPlaceholder="Cari ID entitas..."
        resetHref="/admin/audit-log"
        selects={[
          {
            name: "actorType",
            label: "Tipe Aktor",
            value: actorType ?? "",
            options: [
              { value: "", label: "Semua Tipe" },
              ...Object.values(AuditActorType).map((t) => ({ value: t, label: t })),
            ],
          },
          {
            name: "action",
            label: "Aksi",
            value: action ?? "",
            options: [
              { value: "", label: "Semua Aksi" },
              ...data.actionOptions.map((a) => ({ value: a, label: a })),
            ],
          },
          {
            name: "entityType",
            label: "Entitas",
            value: entityType ?? "",
            options: [
              { value: "", label: "Semua Entitas" },
              ...ENTITY_TYPES.map((e) => ({ value: e, label: e })),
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
        basePath="/admin/audit-log"
        queryParams={{ q: entityId, actorId, actorType, action, entityType, dateFrom, dateTo }}
        page={data.page}
        totalPages={data.totalPages}
        totalItems={data.total}
      />
    </div>
  );
}
