import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Calendar, User } from "lucide-react";
import { ArticleCard } from "@/components/article/article-card";
import { ArticleContent } from "@/components/article/article-content";
import { SafeImage } from "@/components/shared/safe-image";
import { ShareButton } from "@/components/shared/share-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getArticleDetailBySlug } from "@/features/articles/services/get-article";
import { formatDate } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

interface ArticleDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ArticleDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleDetailBySlug(slug);
  if (!article) {
    return { title: "Artikel Tidak Ditemukan" };
  }

  return {
    title: article.title,
    description: article.excerpt,
    openGraph: {
      title: article.title,
      description: article.excerpt,
      images: article.coverImageUrl ? [{ url: article.coverImageUrl }] : undefined,
    },
  };
}

export default async function ArticleDetailPage({
  params,
}: ArticleDetailPageProps) {
  const { slug } = await params;
  const article = await getArticleDetailBySlug(slug);

  if (!article) {
    notFound();
  }

  return (
    <article className="space-y-5 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/kabar"
          className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-ink-700 hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Kabar</span>
        </Link>
        <ShareButton
          title={article.title}
          path={`/kabar/${article.slug}`}
          text={article.excerpt}
        />
      </div>

      <header className="space-y-2.5">
        <Badge variant="primary">{article.category.name}</Badge>
        <h1 className="text-xl font-bold leading-snug text-ink-900">
          {article.title}
        </h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
          <span className="inline-flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{article.authorName}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <time dateTime={article.publishedAt.toISOString()}>
              {formatDate(article.publishedAt, "datetime")}
            </time>
          </span>
        </div>
      </header>

      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-100">
        <SafeImage
          src={article.coverImageUrl}
          alt={article.title}
          fill
          priority
          sizes="(max-width: 480px) 100vw, 480px"
          className="object-cover"
        />
      </div>

      <Card>
        <ArticleContent html={article.contentHtml} />
      </Card>

      {article.sourceNote && (
        <aside
          aria-label="Catatan sumber dan rujukan"
          className="rounded-xl border border-border-subtle bg-slate-50 p-3.5 text-xs text-ink-700"
        >
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-ink-900">
            <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Catatan Sumber &amp; Rujukan</span>
          </div>
          <p className="leading-relaxed break-words">{article.sourceNote}</p>
        </aside>
      )}

      {article.related.length > 0 && (
        <section aria-labelledby="heading-artikel-terkait" className="space-y-3 pt-2">
          <h2
            id="heading-artikel-terkait"
            className="text-base font-bold text-ink-900"
          >
            Artikel Terkait
          </h2>
          <div className="divide-y divide-border-subtle">
            {article.related.map((item) => (
              <ArticleCard key={item.id} article={item} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
