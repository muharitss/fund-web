import "server-only";
import { cache } from "react";
import { ArticleStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { sanitizeHtml } from "@/lib/utils/sanitize";
import {
  buildPublishedArticleWhere,
  PUBLIC_ARTICLE_CARD_SELECT,
  type PublicArticleCardItem,
} from "./list-articles";

export interface ArticleDetailDTO {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  contentHtml: string;
  coverImageUrl: string;
  sourceNote: string | null;
  authorName: string;
  publishedAt: Date;
  category: {
    id: string;
    slug: string;
    name: string;
  };
  related: PublicArticleCardItem[];
}

export interface ArticleDetailRecord {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImageUrl: string;
  sourceNote?: string | null;
  status: ArticleStatus;
  isArchived?: boolean;
  authorName: string;
  publishedAt: Date | null;
  category: {
    id: string;
    slug: string;
    name: string;
  };
}

export interface ArticleDetailRepository {
  findPublishedBySlug: (slug: string, now: Date) => Promise<ArticleDetailRecord | null>;
  findRelatedByCategory: (params: {
    articleId: string;
    categoryId: string;
    now: Date;
    limit: number;
  }) => Promise<PublicArticleCardItem[]>;
  findLatestExcluding: (params: {
    excludeIds: string[];
    now: Date;
    limit: number;
  }) => Promise<PublicArticleCardItem[]>;
}

const defaultRepo: ArticleDetailRepository = {
  findPublishedBySlug: (slug, now) =>
    prisma.article.findFirst({
      where: {
        slug,
        ...buildPublishedArticleWhere(now),
      },
      select: {
        id: true,
        slug: true,
        title: true,
        excerpt: true,
        content: true,
        coverImageUrl: true,
        sourceNote: true,
        status: true,
        isArchived: true,
        authorName: true,
        publishedAt: true,
        category: {
          select: {
            id: true,
            slug: true,
            name: true,
          },
        },
      },
    }),
  findRelatedByCategory: ({ articleId, categoryId, now, limit }) =>
    prisma.article.findMany({
      where: {
        ...buildPublishedArticleWhere(now),
        categoryId,
        id: { not: articleId },
      },
      orderBy: { publishedAt: "desc" },
      take: limit,
      select: PUBLIC_ARTICLE_CARD_SELECT,
    }),
  findLatestExcluding: ({ excludeIds, now, limit }) =>
    prisma.article.findMany({
      where: {
        ...buildPublishedArticleWhere(now),
        id: { notIn: excludeIds },
      },
      orderBy: { publishedAt: "desc" },
      take: limit,
      select: PUBLIC_ARTICLE_CARD_SELECT,
    }),
};

async function loadArticleDetailBySlug(
  trimmed: string,
  now: Date,
  repo: ArticleDetailRepository,
): Promise<ArticleDetailDTO | null> {
  const article = await repo.findPublishedBySlug(trimmed, now);
  if (
    !article ||
    article.isArchived ||
    article.status !== ArticleStatus.PUBLISHED ||
    !article.publishedAt ||
    article.publishedAt.getTime() > now.getTime()
  ) {
    return null;
  }

  const sameCategory = await repo.findRelatedByCategory({
    articleId: article.id,
    categoryId: article.category.id,
    now,
    limit: 3,
  });

  const related = [...sameCategory];
  if (related.length < 3) {
    const excludeIds = [article.id, ...related.map((item) => item.id)];
    const backfill = await repo.findLatestExcluding({
      excludeIds,
      now,
      limit: 3 - related.length,
    });
    for (const candidate of backfill) {
      if (
        candidate.id !== article.id &&
        !related.some((item) => item.id === candidate.id)
      ) {
        related.push(candidate);
      }
    }
  }

  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    contentHtml: sanitizeHtml(article.content),
    coverImageUrl: article.coverImageUrl,
    sourceNote: article.sourceNote?.trim() ? article.sourceNote.trim() : null,
    authorName: article.authorName,
    publishedAt: article.publishedAt,
    category: article.category,
    related: related.slice(0, 3),
  };
}

const getCachedArticleDetailBySlug = cache((trimmedSlug: string) =>
  loadArticleDetailBySlug(trimmedSlug, new Date(), defaultRepo),
);

export async function getArticleDetailBySlug(
  slug: string,
  options: { now?: Date; repo?: ArticleDetailRepository } = {},
): Promise<ArticleDetailDTO | null> {
  const trimmed = slug.trim();
  if (!trimmed) return null;

  if (!options.now && !options.repo) {
    return getCachedArticleDetailBySlug(trimmed);
  }
  return loadArticleDetailBySlug(
    trimmed,
    options.now ?? new Date(),
    options.repo ?? defaultRepo,
  );
}
