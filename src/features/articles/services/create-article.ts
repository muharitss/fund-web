import "server-only";
import { ArticleStatus, AuditActorType } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { sanitizeHtml } from "@/lib/utils/sanitize";
import { generateUniqueSlug } from "@/lib/utils/slug";
import { articleInputSchema } from "@/lib/validations/article";
import { getPrismaErrorCode } from "./prisma-error";

export interface CreateArticleRepository {
  categoryExists(categoryId: string): Promise<boolean>;
  slugExists(slug: string): Promise<boolean>;
  createInTx(input: {
    actorId: string;
    slug: string;
    title: string;
    excerpt: string;
    content: string;
    coverImageUrl: string;
    coverImagePublicId: string | null;
    authorName: string;
    sourceNote: string | null;
    categoryId: string;
    isFeatured: boolean;
    status: ArticleStatus;
    publishedAt: Date | null;
    ip?: string | null;
  }): Promise<{ id: string; slug: string }>;
}

const prismaRepo: CreateArticleRepository = {
  async categoryExists(categoryId) {
    const cat = await prisma.articleCategory.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    return Boolean(cat);
  },
  async slugExists(slug) {
    const found = await prisma.article.findUnique({
      where: { slug },
      select: { id: true },
    });
    return Boolean(found);
  },
  createInTx: (input) =>
    prisma.$transaction(async (tx) => {
      if (input.isFeatured) {
        await tx.article.updateMany({
          where: { isFeatured: true },
          data: { isFeatured: false },
        });
      }

      const created = await tx.article.create({
        data: {
          slug: input.slug,
          title: input.title,
          excerpt: input.excerpt,
          content: input.content,
          coverImageUrl: input.coverImageUrl,
          coverImagePublicId: input.coverImagePublicId,
          authorName: input.authorName,
          sourceNote: input.sourceNote,
          categoryId: input.categoryId,
          isFeatured: input.isFeatured,
          status: input.status,
          publishedAt: input.publishedAt,
        },
        select: { id: true, slug: true },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.ARTICLE_CREATED,
        entityType: "Article",
        entityId: created.id,
        after: {
          slug: created.slug,
          status: input.status,
          isFeatured: input.isFeatured,
          publishedAt: input.publishedAt?.toISOString() ?? null,
        },
        ip: input.ip ?? null,
      });

      return created;
    }),
};

export async function createAdminArticle(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: CreateArticleRepository; now?: () => Date } = {},
): Promise<
  | { ok: true; id: string; slug: string }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string }
> {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Hanya moderator admin yang dapat mengelola artikel." };
  }

  const parsed = articleInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data artikel tidak valid.",
    };
  }

  const data = parsed.data;
  const repo = deps.repo ?? prismaRepo;
  if (!(await repo.categoryExists(data.categoryId))) {
    return { ok: false, statusCode: 404, message: "Kategori artikel tidak ditemukan." };
  }

  let slug = data.slug?.trim() ?? "";
  if (slug) {
    if (await repo.slugExists(slug)) {
      return { ok: false, statusCode: 409, message: "Slug artikel sudah digunakan." };
    }
  } else {
    slug = await generateUniqueSlug(data.title, (candidate) =>
      repo.slugExists(candidate),
    );
  }

  const now = (deps.now ?? (() => new Date()))();
  const sanitizedContent = sanitizeHtml(data.content);
  const publishedAt =
    data.status === ArticleStatus.PUBLISHED
      ? (data.publishedAt ?? now)
      : data.publishedAt;

  if (
    data.isFeatured &&
    (data.status !== ArticleStatus.PUBLISHED ||
      !publishedAt ||
      publishedAt.getTime() > now.getTime())
  ) {
    return {
      ok: false,
      statusCode: 400,
      message:
        "Hanya artikel yang terbit aktif (bukan draft atau terjadwal) yang dapat dijadikan unggulan.",
    };
  }

  try {
    const created = await repo.createInTx({
      actorId: actor.id,
      slug,
      title: data.title,
      excerpt: data.excerpt,
      content: sanitizedContent,
      coverImageUrl: data.coverImageUrl,
      coverImagePublicId: data.coverImagePublicId,
      authorName: data.authorName,
      sourceNote: data.sourceNote,
      categoryId: data.categoryId,
      isFeatured: data.isFeatured,
      status: data.status,
      publishedAt,
      ip: options.ip,
    });

    return { ok: true, id: created.id, slug: created.slug };
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === "P2002") {
      return { ok: false, statusCode: 409, message: "Slug artikel sudah digunakan." };
    }
    if (code === "P2003") {
      return { ok: false, statusCode: 404, message: "Kategori artikel tidak ditemukan." };
    }
    throw error;
  }
}
