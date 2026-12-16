import "server-only";
import { ArticleStatus, AuditActorType } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";

export async function publishArticle(
  actor: CurrentUser | null,
  articleId: string,
  publishedAt?: Date | null,
  options: { ip?: string | null } = {},
): Promise<{ ok: true } | { ok: false; statusCode: 403 | 404 | 409; message: string }> {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Akses ditolak." };
  }

  const existing = await prisma.article.findUnique({
    where: { id: articleId },
    select: { id: true, status: true, isArchived: true, publishedAt: true },
  });
  if (!existing) return { ok: false, statusCode: 404, message: "Artikel tidak ditemukan." };
  if (existing.isArchived) {
    return { ok: false, statusCode: 409, message: "Pulihkan artikel dari arsip terlebih dahulu." };
  }

  const targetDate = publishedAt ?? existing.publishedAt ?? new Date();
  await prisma.$transaction(async (tx) => {
    await tx.article.update({
      where: { id: articleId },
      data: { status: ArticleStatus.PUBLISHED, publishedAt: targetDate },
    });
    await writeAuditLog(tx, {
      actorId: actor.id,
      actorType: AuditActorType.ADMIN,
      action: AUDIT_ACTIONS.ARTICLE_PUBLISHED,
      entityType: "Article",
      entityId: articleId,
      before: { status: existing.status, publishedAt: existing.publishedAt?.toISOString() ?? null },
      after: { status: ArticleStatus.PUBLISHED, publishedAt: targetDate.toISOString() },
      ip: options.ip ?? null,
    });
  });

  return { ok: true };
}

export async function unpublishArticle(
  actor: CurrentUser | null,
  articleId: string,
  options: { ip?: string | null } = {},
): Promise<{ ok: true } | { ok: false; statusCode: 403 | 404; message: string }> {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Akses ditolak." };
  }

  const existing = await prisma.article.findUnique({
    where: { id: articleId },
    select: { id: true, status: true, isFeatured: true, publishedAt: true },
  });
  if (!existing) return { ok: false, statusCode: 404, message: "Artikel tidak ditemukan." };

  await prisma.$transaction(async (tx) => {
    await tx.article.update({
      where: { id: articleId },
      data: {
        status: ArticleStatus.DRAFT,
        isFeatured: false,
        publishedAt: null,
      },
    });
    await writeAuditLog(tx, {
      actorId: actor.id,
      actorType: AuditActorType.ADMIN,
      action: AUDIT_ACTIONS.ARTICLE_UNPUBLISHED,
      entityType: "Article",
      entityId: articleId,
      before: {
        status: existing.status,
        isFeatured: existing.isFeatured,
        publishedAt: existing.publishedAt?.toISOString() ?? null,
      },
      after: {
        status: ArticleStatus.DRAFT,
        isFeatured: false,
        publishedAt: null,
      },
      ip: options.ip ?? null,
    });
  });

  return { ok: true };
}
