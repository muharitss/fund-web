import "server-only";
import { AuditActorType } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { generateUniqueSlug } from "@/lib/utils/slug";
import { articleCategorySchema } from "@/lib/validations/article";
import { getPrismaErrorCode } from "./prisma-error";

export interface ManageCategoryRepository {
  findByIdWithCount(id: string): Promise<{ id: string; name: string; articleCount: number } | null>;
  slugExists(slug: string): Promise<boolean>;
  createInTx(input: { actorId: string; name: string; slug: string; sortOrder: number; ip?: string | null }): Promise<{ id: string }>;
  updateInTx(input: { actorId: string; id: string; prevName: string; name: string; sortOrder: number; ip?: string | null }): Promise<void>;
  deleteInTx(input: { actorId: string; id: string; name: string; ip?: string | null }): Promise<void>;
}

const prismaRepo: ManageCategoryRepository = {
  async findByIdWithCount(id) {
    const row = await prisma.articleCategory.findUnique({
      where: { id },
      select: { id: true, name: true, _count: { select: { articles: true } } },
    });
    if (!row) return null;
    return { id: row.id, name: row.name, articleCount: row._count.articles };
  },
  async slugExists(slug) {
    const found = await prisma.articleCategory.findUnique({
      where: { slug },
      select: { id: true },
    });
    return Boolean(found);
  },
  createInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const created = await tx.articleCategory.create({
        data: { name: input.name, slug: input.slug, sortOrder: input.sortOrder },
        select: { id: true },
      });
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.ARTICLE_CATEGORY_CREATED,
        entityType: "ArticleCategory",
        entityId: created.id,
        after: { name: input.name, slug: input.slug, sortOrder: input.sortOrder },
        ip: input.ip ?? null,
      });
      return created;
    }),
  updateInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.articleCategory.update({
        where: { id: input.id },
        data: { name: input.name, sortOrder: input.sortOrder },
      });
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.ARTICLE_CATEGORY_UPDATED,
        entityType: "ArticleCategory",
        entityId: input.id,
        before: { name: input.prevName },
        after: { name: input.name, sortOrder: input.sortOrder },
        ip: input.ip ?? null,
      });
    }),
  deleteInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.articleCategory.delete({ where: { id: input.id } });
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.ARTICLE_CATEGORY_DELETED,
        entityType: "ArticleCategory",
        entityId: input.id,
        before: { name: input.name },
        ip: input.ip ?? null,
      });
    }),
};

export async function listAdminArticleCategories() {
  const rows = await prisma.articleCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      sortOrder: true,
      _count: { select: { articles: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    sortOrder: r.sortOrder,
    articleCount: r._count.articles,
  }));
}

export async function createArticleCategory(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: ManageCategoryRepository } = {},
) {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false as const, statusCode: 403 as const, message: "Akses ditolak." };
  }
  const parsed = articleCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      statusCode: 400 as const,
      message: parsed.error.issues[0]?.message ?? "Data kategori tidak valid.",
    };
  }
  const repo = deps.repo ?? prismaRepo;
  const slug = await generateUniqueSlug(parsed.data.name, (c) => repo.slugExists(c));
  try {
    const created = await repo.createInTx({
      actorId: actor.id,
      name: parsed.data.name,
      slug,
      sortOrder: parsed.data.sortOrder,
      ip: options.ip,
    });
    return { ok: true as const, id: created.id };
  } catch (error) {
    if (getPrismaErrorCode(error) === "P2002") {
      return { ok: false as const, statusCode: 409 as const, message: "Slug kategori sudah digunakan." };
    }
    throw error;
  }
}

export async function updateArticleCategory(
  actor: CurrentUser | null,
  categoryId: string,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: ManageCategoryRepository } = {},
) {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false as const, statusCode: 403 as const, message: "Akses ditolak." };
  }
  const parsed = articleCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      statusCode: 400 as const,
      message: parsed.error.issues[0]?.message ?? "Data kategori tidak valid.",
    };
  }
  const repo = deps.repo ?? prismaRepo;
  const existing = await repo.findByIdWithCount(categoryId);
  if (!existing) {
    return { ok: false as const, statusCode: 404 as const, message: "Kategori tidak ditemukan." };
  }
  try {
    await repo.updateInTx({
      actorId: actor.id,
      id: categoryId,
      prevName: existing.name,
      name: parsed.data.name,
      sortOrder: parsed.data.sortOrder,
      ip: options.ip,
    });
    return { ok: true as const };
  } catch (error) {
    if (getPrismaErrorCode(error) === "P2025") {
      return { ok: false as const, statusCode: 404 as const, message: "Kategori tidak ditemukan." };
    }
    throw error;
  }
}

export async function deleteArticleCategory(
  actor: CurrentUser | null,
  categoryId: string,
  options: { ip?: string | null } = {},
  deps: { repo?: ManageCategoryRepository } = {},
) {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false as const, statusCode: 403 as const, message: "Akses ditolak." };
  }
  const repo = deps.repo ?? prismaRepo;
  const existing = await repo.findByIdWithCount(categoryId);
  if (!existing) {
    return { ok: false as const, statusCode: 404 as const, message: "Kategori tidak ditemukan." };
  }
  if (existing.articleCount > 0) {
    return {
      ok: false as const,
      statusCode: 409 as const,
      message: `Kategori masih dipakai oleh ${existing.articleCount} artikel dan tidak dapat dihapus.`,
    };
  }
  try {
    await repo.deleteInTx({
      actorId: actor.id,
      id: categoryId,
      name: existing.name,
      ip: options.ip,
    });
    return { ok: true as const };
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === "P2003") {
      return {
        ok: false as const,
        statusCode: 409 as const,
        message: "Kategori masih dipakai oleh artikel dan tidak dapat dihapus.",
      };
    }
    if (code === "P2025") {
      return { ok: false as const, statusCode: 404 as const, message: "Kategori tidak ditemukan." };
    }
    throw error;
  }
}
