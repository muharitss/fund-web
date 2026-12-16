import type { Metadata } from "next";
import Link from "next/link";
import { AIKnowledgeCategory, AIKnowledgeStatus } from "@prisma/client";
import { PlusCircle, Sparkles, ThumbsUp } from "lucide-react";
import { AIFaqManager } from "@/components/admin/ai-faq-manager";
import { AIKnowledgeRowActions } from "@/components/admin/ai-knowledge-row-actions";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { listKnowledgeAdminData } from "@/features/ai-assistant/services/knowledge/list";
import { getAiFeedbackAnalytics } from "@/features/ai-assistant/services/log-kb-gap";
import { requireAdminPagePermission } from "@/lib/auth/guards";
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
  await requireAdminPagePermission("/admin/knowledge-base", "MODERATOR_MANAGE");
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

  const [data, aiAnalytics] = await Promise.all([
    listKnowledgeAdminData({ q, category, status, page }),
    getAiFeedbackAnalytics(),
  ]);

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

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-ink-900">
              Pertanyaan Belum Terjawab &amp; Feedback AI
            </h2>
            <p className="text-xs text-ink-500">
              Ringkasan kepuasan jawaban AI serta topik pertanyaan yang belum ditemukan di KB (tanpa PII).
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-slate-50 px-3 py-1.5">
              <ThumbsUp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>
                Helpfulness:{" "}
                <strong>
                  {aiAnalytics.helpfulnessRatePct !== null
                    ? `${aiAnalytics.helpfulnessRatePct}%`
                    : "-"}
                </strong>{" "}
                ({aiAnalytics.helpfulCount}/{aiAnalytics.totalFeedbacks})
              </span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-slate-50 px-3 py-1.5">
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>
                Terjawab dari KB:{" "}
                <strong>
                  {aiAnalytics.kbAnsweredRatePct !== null
                    ? `${aiAnalytics.kbAnsweredRatePct}%`
                    : "-"}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {aiAnalytics.topKbGaps.length === 0 ? (
          <p className="text-xs text-ink-500">
            Belum ada kesenjangan knowledge base atau feedback negatif yang tercatat.
          </p>
        ) : (
          <ul className="divide-y divide-border-subtle text-xs">
            {aiAnalytics.topKbGaps.map((gap, idx) => {
              const createHref = `/admin/knowledge-base/baru?title=${encodeURIComponent(gap.snippet)}&category=${encodeURIComponent(gap.topicCategory ?? "LAINNYA")}`;
              return (
                <li
                  key={`${gap.topicCategory ?? "LAINNYA"}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium text-ink-900">{gap.snippet}</p>
                    <p className="text-[11px] text-ink-500">
                      Kategori: {gap.topicCategory ?? "LAINNYA"} · Muncul {gap.count}x
                      {gap.unhelpfulCount > 0 ? ` · Kurang membantu ${gap.unhelpfulCount}x` : ""}
                    </p>
                  </div>
                  <Link
                    href={createHref}
                    className="inline-flex min-h-9 shrink-0 items-center rounded-lg border border-emerald-200 bg-primary-soft/50 px-3 text-xs font-semibold text-primary-hover hover:bg-primary-soft"
                  >
                    Buat Artikel KB dari Topik Ini
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
