import "server-only";
import { ArticleStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function listAdminArticles(params: {
  q?: string;
  status?: ArticleStatus;
  categoryId?: string;
  archived?: "yes" | "no";
  page?: number;
  pageSize?: number;
}) {
  const rawPage = params.page ?? 1;
  const page = Number.isFinite(rawPage)
    ? Math.min(1000, Math.max(1, Math.floor(rawPage)))
    : 1;
  const rawPageSize = params.pageSize ?? 20;
  const pageSize = Number.isFinite(rawPageSize)
    ? Math.min(50, Math.max(1, Math.floor(rawPageSize)))
    : 20;
  const where: Prisma.ArticleWhereInput = {
    isArchived: params.archived === "yes",
  };

  if (params.status) where.status = params.status;
  if (params.categoryId) where.categoryId = params.categoryId;
  if (params.q?.trim()) {
    const q = params.q.trim();
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
    ];
  }

  const [total, items] = await Promise.all([
    prisma.article.count({ where }),
    prisma.article.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        slug: true,
        title: true,
        status: true,
        isFeatured: true,
        isArchived: true,
        authorName: true,
        publishedAt: true,
        createdAt: true,
        category: { select: { id: true, name: true } },
      },
    }),
  ]);

  return {
    items,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getAdminArticleById(id: string) {
  return prisma.article.findUnique({
    where: { id },
    include: {
      category: { select: { id: true, name: true } },
    },
  });
}
