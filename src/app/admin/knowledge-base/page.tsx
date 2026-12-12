import type { Metadata } from "next";
import Link from "next/link";
import { AIKnowledgeCategory, AIKnowledgeStatus, Role } from "@prisma/client";
import { PlusCircle } from "lucide-react";
import { AIFaqManager } from "@/components/admin/ai-faq-manager";
import { AIKnowledgeRowActions } from "@/components/admin/ai-knowledge-row-actions";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { listKnowledgeAdminData } from "@/features/ai-assistant/services/knowledge/list";
import { requirePageRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Knowledge Base AI | Admin",
};

type KBRow = Awaited<ReturnType<typeof listKnowledgeAdminData>>["kbItems"][number];

export default async function AdminKnowledgeBasePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePageRole("/admin/knowledge-base", Role.ADMIN);
  const raw = await searchParams;
  const q = typeof raw.q === "string" ? raw.q : undefined;
  const catRaw = typeof raw.category === "string" ? raw.category : undefined;
  const category =
    catRaw && Object.values(AIKnowledgeCategory).includes(catRaw as AIKnowledgeCategory)
      ? (catRaw as AIKnowledgeCategory)
      : undefined;
  const statusRaw = typeof raw.status === "string" ? raw.status : undefined;
  const status =
    statusRaw && Object.values(AIKnowledgeStatus).includes(statusRaw as AIKnowledgeStatus)
      ? (statusRaw as AIKnowledgeStatus)
      : undefined;
  const page = Math.max(1, Number(typeof raw.page === "string" ? raw.page : 1) || 1);

  const data = await listKnowledgeAdminData({ q, category, status, page });

  const columns: DataTableColumn<KBRow>[] = [
    {
      key: "title",
      header: "Judul & Sumber",
      render: (row) => (
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5">
            <Link
              href={`/admin/knowledge-base/${row.id}`}
              className="font-semibold text-ink-900 hover:text-primary"
            >
              {row.title}
            </Link>
            {row.isDemo && <Badge variant="warning">Demo</Badge>}
          </div>
          <p className="text-xs text-ink-500">
            {row.category} ·{" "}
            {row.sourceReference ? `Sumber: ${row.sourceReference}` : "Belum ada rujukan"}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <div className="space-y-1">
          <StatusBadge status={row.status} />
          {row.status === AIKnowledgeStatus.PUBLISHED && (
            <p className="text-[10px] font-semibold text-emerald-700">Dipakai AI</p>
          )}
        </div>
      ),
    },
    {
      key: "updatedAt",
      header: "Diperbarui",
      render: (row) => (
        <span className="text-xs text-ink-500">{formatDate(row.updatedAt, "short")}</span>
      ),
    },
    {
      key: "actions",
      header: "Aksi",
      render: (row) => <AIKnowledgeRowActions id={row.id} status={row.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge Base & FAQ AI Assistant"
        description="Satu-satunya sumber jawaban AI Assistant. Konten keagamaan wajib memiliki rujukan sebelum terbit."
        actions={
          <Link
            href="/admin/knowledge-base/baru"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Pengetahuan</span>
          </Link>
        }
      />

      <FilterBar
        actionPath="/admin/knowledge-base"
        searchValue={q}
        searchPlaceholder="Cari judul, isi, atau pertanyaan FAQ..."
        resetHref="/admin/knowledge-base"
        selects={[
          {
            name: "category",
            label: "Kategori",
            value: category ?? "",
            options: [
              { value: "", label: "Semua Kategori" },
              ...Object.values(AIKnowledgeCategory).map((c) => ({ value: c, label: c })),
            ],
          },
          {
            name: "status",
            label: "Status",
            value: status ?? "",
            options: [
              { value: "", label: "Semua Status" },
              ...Object.values(AIKnowledgeStatus).map((s) => ({ value: s, label: s })),
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        rows={data.kbItems}
        rowKey={(row) => row.id}
        basePath="/admin/knowledge-base"
        queryParams={{ q, category, status }}
        page={data.page}
        totalPages={data.totalPages}
        totalItems={data.kbTotal}
      />

      <AIFaqManager faqs={data.faqs} />
    </div>
  );
}
