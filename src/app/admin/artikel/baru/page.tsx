import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { ArticleForm } from "@/components/admin/article-form";
import { PageHeader } from "@/components/admin/page-header";
import { listAdminArticleCategories } from "@/features/articles/services/manage-categories";
import { requirePageRole } from "@/lib/auth/guards";
import { isCloudinaryConfigured } from "@/lib/cloudinary/upload";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tulis Artikel | Admin",
};

export default async function AdminNewArticlePage() {
  await requirePageRole("/admin/artikel", Role.ADMIN);
  const categories = await listAdminArticleCategories();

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
        title="Tulis Artikel Baru"
        description="Konten disanitasi saat disimpan dan saat ditampilkan."
      />
      <ArticleForm
        categories={categories}
        cloudinaryEnabled={isCloudinaryConfigured()}
      />
    </div>
  );
}
