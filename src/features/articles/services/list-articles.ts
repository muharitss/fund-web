import "server-only";
import { ArticleStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  ARTICLE_PAGE_SIZE,
  parseArticleQuery,
  type ArticleQuery,
} from "@/lib/validations/article-query";

export interface PublicArticleCategory {
  id: string;
  slug: string;
  name: string;
}

export interface PublicArticleCardItem {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverImageUrl: string;
  isFeatured: boolean;
  authorName: string;
  publishedAt: Date | null;
  category: PublicArticleCategory;
}

export interface ListArticlesResult {
  featured: PublicArticleCardItem | null;
  items: PublicArticleCardItem[];
  categories: PublicArticleCategory[];
  total: number;
  page: number;
  totalPages: number;
  query: ArticleQuery;
}

export const PUBLIC_ARTICLE_CARD_SELECT = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  coverImageUrl: true,
  isFeatured: true,
  authorName: true,
  publishedAt: true,
  category: {
    select: {
      id: true,
      slug: true,
      name: true,
    },
  },
} as const;

export function buildPublishedArticleWhere(
  now: Date = new Date(),
): Prisma.ArticleWhereInput {
  return {
    isArchived: false,
    status: ArticleStatus.PUBLISHED,
    publishedAt: {
      not: null,
      lte: now,
    },
  };
}

export interface ListArticlesRepository {
  findCategories: () => Promise<PublicArticleCategory[]>;
  findFeatured: (now: Date) => Promise<PublicArticleCardItem | null>;
  findLatest?: (params: {
    where: Prisma.ArticleWhereInput;
    take: number;
  }) => Promise<PublicArticleCardItem[]>;
  countAndFind: (params: {
    where: Prisma.ArticleWhereInput;
    skip: number;
    take: number;
  }) => Promise<{ total: number; items: PublicArticleCardItem[] }>;
}

const defaultRepo: ListArticlesRepository = {
  findCategories: () =>
    prisma.articleCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, slug: true, name: true },
    }),
  findFeatured: (now) =>
    prisma.article.findFirst({
      where: {
        ...buildPublishedArticleWhere(now),
        isFeatured: true,
      },
      orderBy: { publishedAt: "desc" },
      select: PUBLIC_ARTICLE_CARD_SELECT,
    }),
  findLatest: ({ where, take }) =>
    prisma.article.findMany({
      where,
      orderBy: { publishedAt: "desc" },
      take,
      select: PUBLIC_ARTICLE_CARD_SELECT,
    }),
  async countAndFind({ where, skip, take }) {
    const [total, items] = await Promise.all([
      prisma.article.count({ where }),
      prisma.article.findMany({
        where,
        orderBy: { publishedAt: "desc" },
        skip,
        take,
        select: PUBLIC_ARTICLE_CARD_SELECT,
      }),
    ]);
    return { total, items };
  },
};

export async function getLatestArticles(
  limit = 3,
  now: Date = new Date(),
  repo: Pick<ListArticlesRepository, "findLatest"> &
    Partial<Pick<ListArticlesRepository, "countAndFind">> = defaultRepo,
): Promise<PublicArticleCardItem[]> {
  const where = buildPublishedArticleWhere(now);
  if (repo.findLatest) {
    return repo.findLatest({ where, take: limit });
  }
  if (repo.countAndFind) {
    const { items } = await repo.countAndFind({ where, skip: 0, take: limit });
    return items;
  }
  return [];
}

export async function listArticles(
  rawSearchParams: Record<string, string | string[] | undefined>,
  options: { now?: Date; repo?: ListArticlesRepository } = {},
): Promise<ListArticlesResult> {
  const now = options.now ?? new Date();
  const repo = options.repo ?? defaultRepo;
  const query = parseArticleQuery(rawSearchParams);

  const hasActiveSearch = Boolean(query.q && query.q.length >= 2);
  const isUnfiltered = !query.kategori && !hasActiveSearch;
  const showFeatured = query.halaman === 1 && isUnfiltered;

  const [categories, activeFeatured] = await Promise.all([
    repo.findCategories(),
    isUnfiltered ? repo.findFeatured(now) : Promise.resolve(null),
  ]);

  const where: Prisma.ArticleWhereInput = buildPublishedArticleWhere(now);

  if (query.kategori) {
    where.category = { slug: query.kategori };
  }

  if (hasActiveSearch && query.q) {
    where.OR = [
      { title: { contains: query.q, mode: "insensitive" } },
      { excerpt: { contains: query.q, mode: "insensitive" } },
    ];
  }

  if (activeFeatured) {
    where.id = { not: activeFeatured.id };
  }

  const skip = (query.halaman - 1) * ARTICLE_PAGE_SIZE;
  const { total, items } = await repo.countAndFind({
    where,
    skip,
    take: ARTICLE_PAGE_SIZE,
  });

  const totalPages = Math.max(1, Math.ceil(total / ARTICLE_PAGE_SIZE));

  return {
    featured: showFeatured ? activeFeatured : null,
    items,
    categories,
    total,
    page: query.halaman,
    totalPages,
    query,
  };
}
