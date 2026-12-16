import "server-only";
import { AIKnowledgeStatus, AuditActorType } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";

export async function archiveKnowledgeEntry(
  actor: CurrentUser | null,
  id: string,
  options: { ip?: string | null } = {},
) {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false as const, statusCode: 403 as const, message: "Akses ditolak." };
  }
  const existing = await prisma.aIKnowledgeBase.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!existing) {
    return { ok: false as const, statusCode: 404 as const, message: "Entri tidak ditemukan." };
  }
  await prisma.$transaction(async (tx) => {
    await tx.aIKnowledgeBase.update({
      where: { id },
      data: { status: AIKnowledgeStatus.ARCHIVED },
    });
    await writeAuditLog(tx, {
      actorId: actor.id,
      actorType: AuditActorType.ADMIN,
      action: AUDIT_ACTIONS.AI_KNOWLEDGE_ARCHIVED,
      entityType: "AIKnowledgeBase",
      entityId: id,
      before: { status: existing.status },
      after: { status: AIKnowledgeStatus.ARCHIVED },
      ip: options.ip ?? null,
    });
  });
  return { ok: true as const };
}

export async function archiveAiFaq(
  actor: CurrentUser | null,
  id: string,
  options: { ip?: string | null } = {},
) {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false as const, statusCode: 403 as const, message: "Akses ditolak." };
  }
  const existing = await prisma.aIFAQ.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!existing) {
    return { ok: false as const, statusCode: 404 as const, message: "FAQ tidak ditemukan." };
  }
  await prisma.$transaction(async (tx) => {
    await tx.aIFAQ.update({
      where: { id },
      data: { status: AIKnowledgeStatus.ARCHIVED },
    });
    await writeAuditLog(tx, {
      actorId: actor.id,
      actorType: AuditActorType.ADMIN,
      action: AUDIT_ACTIONS.AI_FAQ_ARCHIVED,
      entityType: "AIFAQ",
      entityId: id,
      before: { status: existing.status },
      after: { status: AIKnowledgeStatus.ARCHIVED },
      ip: options.ip ?? null,
    });
  });
  return { ok: true as const };
}
