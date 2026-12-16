import Link from "next/link";
import { SafeImage } from "@/components/shared/safe-image";
import { Badge } from "@/components/ui/badge";
import type { PublicArticleCardItem } from "@/features/articles/services/list-articles";
import { formatDate } from "@/lib/utils/format";

export interface ArticleCardProps {
  article: PublicArticleCardItem;
  featured?: boolean;
}

export function ArticleCard({ article, featured = false }: ArticleCardProps) {
  const dateLabel = article.publishedAt
    ? formatDate(article.publishedAt, "short")
    : "-";

  if (featured) {
    return (
      <Link
        href={`/kabar/${article.slug}`}
        className="block transition-opacity active:opacity-85"
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-slate-100">
          <SafeImage
            src={article.coverImageUrl}
            alt={article.title}
            fill
            sizes="(max-width: 480px) 100vw, 480px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 space-y-1 p-4 text-white">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="primary"
                className="border-white/20 bg-primary/90 text-white"
              >
                {article.category.name}
              </Badge>
              <span className="text-xs text-slate-200">{dateLabel}</span>
            </div>
            <h2 className="line-clamp-2 text-base font-bold leading-snug">
              {article.title}
            </h2>
            <p className="line-clamp-1 text-xs text-slate-100">
              {article.excerpt}
            </p>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`/kabar/${article.slug}`}
      className="block rounded-lg transition-colors active:bg-slate-100/70"
    >
      <div className="flex gap-3 bg-transparent py-4">
        <div className="relative h-28 w-40 shrink-0 self-start overflow-hidden rounded-lg bg-slate-100">
          <SafeImage
            src={article.coverImageUrl}
            alt={article.title}
            fill
            sizes="160px"
            className="object-cover"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-1">
          <div className="flex items-center gap-2">
            <Badge variant="primary" className="px-2 py-0 text-[10px]">
              {article.category.name}
            </Badge>
            <span className="truncate text-[11px] text-ink-500">{dateLabel}</span>
          </div>
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-ink-900">
            {article.title}
          </h3>
          <p className="line-clamp-2 text-xs leading-relaxed text-ink-500">
            {article.excerpt}
          </p>
        </div>
      </div>
    </Link>
  );
}
