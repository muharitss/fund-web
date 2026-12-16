import "server-only";
import { ArticleStatus, AuditActorType } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { deleteCloudinaryAsset } from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";
import { sanitizeHtml } from "@/lib/utils/sanitize";
import { articleInputSchema } from "@/lib/validations/article";
import { getPrismaErrorCode } from "./prisma-error";

export interface UpdateArticleRepository {
  findById(id: string): Promise<{
    id: string;
    slug: string;
    status: ArticleStatus;
    isFeatured: boolean;
    isArchived: boolean;
    coverImagePublicId: string | null;
    publishedAt: Date | null;
  } | null>;
  categoryExists(categoryId: string): Promise<boolean>;
  slugExistsOther(slug: string, excludeId: string): Promise<boolean>;
  updateInTx(input: {
    articleId: string;
    actorId: string;
    prevSlug: string;
    prevStatus: ArticleStatus;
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
  }): Promise<void>;
}

const prismaRepo: UpdateArticleRepository = {
  findById: (id) =>
    prisma.article.findUnique({
      where: { id },
      select: {
        id: true,
        slug: true,
        status: true,
        isFeatured: true,
        isArchived: true,
        coverImagePublicId: true,
        publishedAt: true,
      },
    }),
  async categoryExists(categoryId) {
    const c = await prisma.articleCategory.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    return Boolean(c);
  },
  async slugExistsOther(slug, excludeId) {
    const found = await prisma.article.findFirst({
      where: { slug, id: { not: excludeId } },
      select: { id: true },
    });
    return Boolean(found);
  },
  updateInTx: (input) =>
    prisma.$transaction(async (tx) => {
      if (input.isFeatured) {
        await tx.article.updateMany({
          where: { isFeatured: true, id: { not: input.articleId } },
          data: { isFeatured: false },
        });
      }

      await tx.article.update({
        where: { id: input.articleId },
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
      });

      const slugChangedAfterPublish =
        input.prevStatus === ArticleStatus.PUBLISHED && input.prevSlug !== input.slug;

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.ARTICLE_UPDATED,
        entityType: "Article",
        entityId: input.articleId,
        before: { slug: input.prevSlug, status: input.prevStatus },
        after: {
          slug: input.slug,
          status: input.status,
          isFeatured: input.isFeatured,
          publishedAt: input.publishedAt?.toISOString() ?? null,
          slugChangedAfterPublish,
        },
        ip: input.ip ?? null,
      });
    }),
};

export async function updateAdminArticle(
  actor: CurrentUser | null,
  articleId: string,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: {
    repo?: UpdateArticleRepository;
    now?: () => Date;
    deleteCover?: (publicId: string) => Promise<void>;
  } = {},
): Promise<
  | { ok: true; warning?: string }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string }
> {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Hanya moderator admin yang dapat mengubah artikel." };
  }

  const parsed = articleInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data artikel tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const existing = await repo.findById(articleId);
  if (!existing) {
    return { ok: false, statusCode: 404, message: "Artikel tidak ditemukan." };
  }

  const data = parsed.data;
  if (
    existing.isArchived &&
    (data.status === ArticleStatus.PUBLISHED || data.isFeatured)
  ) {
    return {
      ok: false,
      statusCode: 409,
      message:
        "Pulihkan artikel dari arsip terlebih dahulu sebelum menerbitkan atau menjadikannya unggulan.",
    };
  }

  if (!(await repo.categoryExists(data.categoryId))) {
    return { ok: false, statusCode: 404, message: "Kategori artikel tidak ditemukan." };
  }

  const nextSlug = data.slug?.trim() || existing.slug;
  if (await repo.slugExistsOther(nextSlug, articleId)) {
    return { ok: false, statusCode: 409, message: "Slug sudah dipakai artikel lain." };
  }

  const now = (deps.now ?? (() => new Date()))();
  const publishedAt =
    data.status === ArticleStatus.PUBLISHED
      ? (data.publishedAt ?? existing.publishedAt ?? now)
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
    await repo.updateInTx({
      articleId,
      actorId: actor.id,
      prevSlug: existing.slug,
      prevStatus: existing.status,
      slug: nextSlug,
      title: data.title,
      excerpt: data.excerpt,
      content: sanitizeHtml(data.content),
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
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === "P2002") {
      return { ok: false, statusCode: 409, message: "Slug sudah dipakai artikel lain." };
    }
    if (code === "P2003") {
      return { ok: false, statusCode: 404, message: "Kategori artikel tidak ditemukan." };
    }
    if (code === "P2025") {
      return { ok: false, statusCode: 404, message: "Artikel tidak ditemukan." };
    }
    throw error;
  }

  if (
    existing.coverImagePublicId &&
    existing.coverImagePublicId !== data.coverImagePublicId
  ) {
    const deleteCover =
      deps.deleteCover ?? ((publicId: string) => deleteCloudinaryAsset(publicId));
    try {
      await deleteCover(existing.coverImagePublicId);
    } catch {
      // Abaikan kegagalan cleanup gambar sampul lama.
    }
  }

  const warning =
    existing.status === ArticleStatus.PUBLISHED && existing.slug !== nextSlug
      ? "Slug diubah setelah artikel terbit; tautan lama mungkin tidak lagi dapat diakses."
      : undefined;

  return { ok: true, warning };
}
