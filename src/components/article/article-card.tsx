import Link from "next/link";
import { SafeImage } from "@/components/shared/safe-image";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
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
      <Link href={`/kabar/${article.slug}`} className="block">
        <Card padded={false} className="overflow-hidden transition-shadow hover:shadow-sm">
          <div className="relative aspect-video w-full bg-slate-100">
            <SafeImage
              src={article.coverImageUrl}
              alt={article.title}
              fill
              sizes="(max-width: 430px) 100vw, 430px"
              className="object-cover"
            />
          </div>
          <div className="space-y-2 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">{article.category.name}</Badge>
              <span className="text-xs text-ink-500">{dateLabel}</span>
            </div>
            <h2 className="line-clamp-2 text-base font-bold leading-snug text-ink-900">
              {article.title}
            </h2>
            <p className="line-clamp-2 text-xs leading-relaxed text-ink-500">
              {article.excerpt}
            </p>
          </div>
        </Card>
      </Link>
    );
  }

  return (
    <Link href={`/kabar/${article.slug}`} className="block">
      <Card padded={false} className="overflow-hidden transition-shadow hover:shadow-sm">
        <div className="flex gap-3 p-3">
          <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100">
            <SafeImage
              src={article.coverImageUrl}
              alt={article.title}
              fill
              sizes="96px"
              className="object-cover"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-1">
            <div className="flex items-center gap-2">
              <Badge variant="neutral" className="px-2 py-0 text-[10px]">
                {article.category.name}
              </Badge>
              <span className="truncate text-[11px] text-ink-500">{dateLabel}</span>
            </div>
            <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-ink-900">
              {article.title}
            </h3>
            <p className="line-clamp-1 text-xs text-ink-500">{article.excerpt}</p>
          </div>
        </div>
      </Card>
    </Link>
  );
}
