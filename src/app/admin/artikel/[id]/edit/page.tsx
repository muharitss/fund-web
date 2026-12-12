import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { ArticleForm } from "@/components/admin/article-form";
import { PageHeader } from "@/components/admin/page-header";
import { getAdminArticleById } from "@/features/articles/services/list-admin-articles";
import { listAdminArticleCategories } from "@/features/articles/services/manage-categories";
import { requirePageRole } from "@/lib/auth/guards";
import { isCloudinaryConfigured } from "@/lib/cloudinary/upload";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit Artikel | Admin",
};

function toDatetimeLocal(d: Date | null): string {
  if (!d) return "";
  const jakarta = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  return jakarta.toISOString().slice(0, 16);
}

export default async function AdminEditArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageRole("/admin/artikel", Role.ADMIN);
  const { id } = await params;
  const [article, categories] = await Promise.all([
    getAdminArticleById(id),
    listAdminArticleCategories(),
  ]);
  if (!article) notFound();

  return (
    <div className="space-y-4">
      <Link
        href="/admin/artikel"
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kembali</span>
      </Link>
      <PageHeader
        title={`Edit: ${article.title}`}
        description={article.isArchived ? "Status: Diarsipkan" : `Slug: ${article.slug}`}
      />
      <ArticleForm
        categories={categories}
        cloudinaryEnabled={isCloudinaryConfigured()}
        initial={{
          id: article.id,
          title: article.title,
          slug: article.slug,
          excerpt: article.excerpt,
          content: article.content,
          categoryId: article.categoryId,
          coverImageUrl: article.coverImageUrl,
          coverImagePublicId: article.coverImagePublicId,
          authorName: article.authorName,
          sourceNote: article.sourceNote,
          isFeatured: article.isFeatured,
          status: article.status,
          publishedAt: toDatetimeLocal(article.publishedAt),
        }}
      />
    </div>
  );
}
