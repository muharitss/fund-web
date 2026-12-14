import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArticleCard } from "@/components/article/article-card";
import { ArticleFilters } from "@/components/article/article-filters";
import { ArticleListSkeleton } from "@/components/public/home-skeletons";
import { SiteFooter } from "@/components/public/site-footer";
import { UrlPagination } from "@/components/shared/url-pagination";
import { EmptyState } from "@/components/ui/empty-state";
import { listArticles } from "@/features/articles/services/list-articles";
import { getSiteSettings } from "@/features/settings/services/get-site-settings";
import { parseArticleQuery } from "@/lib/validations/article-query";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kabar & Edukasi",
  description:
    "Berita penyaluran program dan artikel edukasi seputar zakat, infak, sedekah, serta wakaf.",
};

interface KabarPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function KabarContent({
  rawParams,
}: {
  rawParams: Record<string, string | string[] | undefined>;
}) {
  const result = await listArticles(rawParams);

  return (
    <div className="space-y-4">
      <ArticleFilters query={result.query} categories={result.categories} />

      {!result.featured && result.items.length === 0 ? (
        <EmptyState
          title="Artikel tidak ditemukan"
          description="Coba kata kunci lain atau lihat seluruh kabar yang tersedia."
          action={
            <Link
              href="/kabar"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Reset Filter
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {result.featured && (
            <ArticleCard article={result.featured} featured />
          )}

          {result.items.length > 0 && (
            <div className="divide-y divide-border-subtle">
              {result.items.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          )}

          <UrlPagination page={result.page} totalPages={result.totalPages} />
        </div>
      )}
    </div>
  );
}

export default async function KabarListPage({ searchParams }: KabarPageProps) {
  const [rawParams, settings] = await Promise.all([
    searchParams,
    getSiteSettings(),
  ]);
  const query = parseArticleQuery(rawParams);

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 space-y-4 px-4 py-4">
        <div>
          <h1 className="text-lg font-bold text-ink-900">Kabar &amp; Edukasi</h1>
          <p className="text-xs text-ink-500">
            Update penyaluran amanah dan wawasan filantropi Islam.
          </p>
        </div>

        <Suspense
          key={JSON.stringify(query)}
          fallback={<ArticleListSkeleton count={4} />}
        >
          <KabarContent rawParams={rawParams} />
        </Suspense>
      </div>

      <SiteFooter settings={settings} />
    </div>
  );
}
