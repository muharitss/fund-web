import type { Metadata } from "next";
import Link from "next/link";
import { ArticleStatus } from "@prisma/client";
import { PlusCircle, Star } from "lucide-react";
import { ArticleCategoryManager } from "@/components/admin/article-category-manager";
import { ArticleRowActions } from "@/components/admin/article-row-actions";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { listAdminArticles } from "@/features/articles/services/list-admin-articles";
import { listAdminArticleCategories } from "@/features/articles/services/manage-categories";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { formatDate } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kelola Artikel | Admin",
};

type ArticleRow = Awaited<ReturnType<typeof listAdminArticles>>["items"][number];

export default async function AdminArticlesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/artikel", "MODERATOR_MANAGE");
  const raw = await searchParams;
  const q = typeof raw.q === "string" ? raw.q : undefined;
  const statusRaw = typeof raw.status === "string" ? raw.status : undefined;
  const status =
    statusRaw && Object.values(ArticleStatus).includes(statusRaw as ArticleStatus)
      ? (statusRaw as ArticleStatus)
      : undefined;
  const categoryId =
    typeof raw.categoryId === "string" && raw.categoryId ? raw.categoryId : undefined;
  const archived = raw.archived === "yes" ? "yes" : "no";
  const parsedPage = Number(typeof raw.page === "string" ? raw.page : 1);
  const page = Number.isFinite(parsedPage)
    ? Math.min(1000, Math.max(1, Math.floor(parsedPage)))
    : 1;

  const [data, categories] = await Promise.all([
    listAdminArticles({ q, status, categoryId, archived, page }),
    listAdminArticleCategories(),
  ]);

  const columns: DataTableColumn<ArticleRow>[] = [
    {
      key: "title",
      header: "Artikel",
      render: (row) => (
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5">
            <Link
              href={`/admin/artikel/${row.id}/edit`}
              className="font-semibold text-ink-900 hover:text-primary"
            >
              {row.title}
            </Link>
            {row.isFeatured && (
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-label="Unggulan" />
            )}
          </div>
          <p className="text-xs text-ink-500">
            {row.category.name} · {row.authorName}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusBadge status={row.isArchived ? "ARCHIVED" : row.status} />
      ),
    },
    {
      key: "publishedAt",
      header: "Jadwal / Terbit",
      render: (row) => (
        <span className="text-xs text-ink-500">
          {row.publishedAt ? formatDate(row.publishedAt, "datetime") : "-"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Aksi",
      render: (row) => (
        <ArticleRowActions
          articleId={row.id}
          status={row.status}
          isArchived={row.isArchived}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen Artikel & Kabar"
        description="Buat, jadwalkan, terbitkan, atau arsipkan artikel edukasi dan kabar lembaga."
        actions={
          <Link
            href="/admin/artikel/baru"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Tulis Artikel</span>
          </Link>
        }
      />

      <FilterBar
        actionPath="/admin/artikel"
        searchValue={q}
        searchPlaceholder="Cari judul atau slug artikel..."
        resetHref="/admin/artikel"
        selects={[
          {
            name: "status",
            label: "Status",
            value: status ?? "",
            options: [
              { value: "", label: "Semua Status" },
              { value: ArticleStatus.DRAFT, label: "Draft" },
              { value: ArticleStatus.PUBLISHED, label: "Terbit / Terjadwal" },
            ],
          },
          {
            name: "categoryId",
            label: "Kategori",
            value: categoryId ?? "",
            options: [
              { value: "", label: "Semua Kategori" },
              ...categories.map((c) => ({ value: c.id, label: c.name })),
            ],
          },
          {
            name: "archived",
            label: "Arsip",
            value: archived,
            options: [
              { value: "no", label: "Aktif" },
              { value: "yes", label: "Diarsipkan" },
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        rows={data.items}
        rowKey={(row) => row.id}
        basePath="/admin/artikel"
        queryParams={{ q, status, categoryId, archived }}
        page={data.page}
        totalPages={data.totalPages}
        totalItems={data.total}
      />

      <ArticleCategoryManager categories={categories} />
    </div>
  );
}
