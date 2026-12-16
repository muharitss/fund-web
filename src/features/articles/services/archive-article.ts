import "server-only";
import { ArticleStatus, AuditActorType } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";

export async function setArticleArchived(
  actor: CurrentUser | null,
  articleId: string,
  isArchived: boolean,
  options: { ip?: string | null } = {},
): Promise<{ ok: true } | { ok: false; statusCode: 403 | 404; message: string }> {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Akses ditolak." };
  }

  const existing = await prisma.article.findUnique({
    where: { id: articleId },
    select: { id: true, isArchived: true, status: true, isFeatured: true },
  });
  if (!existing) return { ok: false, statusCode: 404, message: "Artikel tidak ditemukan." };

  await prisma.$transaction(async (tx) => {
    await tx.article.update({
      where: { id: articleId },
      data: {
        isArchived,
        ...(isArchived ? { isFeatured: false, status: ArticleStatus.DRAFT } : {}),
      },
    });
    await writeAuditLog(tx, {
      actorId: actor.id,
      actorType: AuditActorType.ADMIN,
      action: isArchived
        ? AUDIT_ACTIONS.ARTICLE_ARCHIVED
        : AUDIT_ACTIONS.ARTICLE_RESTORED,
      entityType: "Article",
      entityId: articleId,
      before: { isArchived: existing.isArchived, status: existing.status },
      after: { isArchived },
      ip: options.ip ?? null,
    });
  });

  return { ok: true };
}
