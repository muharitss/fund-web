import "server-only";
import { AIKnowledgeStatus, AuditActorType } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  aiFaqInputSchema,
  aiKnowledgeInputSchema,
  validatePublishSourceRequirement,
} from "@/lib/validations/ai-knowledge";

export async function updateKnowledgeEntry(
  actor: CurrentUser | null,
  id: string,
  rawInput: unknown,
  options: { ip?: string | null } = {},
) {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false as const, statusCode: 403 as const, message: "Akses ditolak." };
  }

  const parsed = aiKnowledgeInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      statusCode: 400 as const,
      message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
    };
  }

  const existing = await prisma.aIKnowledgeBase.findUnique({ where: { id } });
  if (!existing) {
    return { ok: false as const, statusCode: 404 as const, message: "Entri tidak ditemukan." };
  }

  const data = parsed.data;
  if (data.status === AIKnowledgeStatus.PUBLISHED) {
    const sourceError = validatePublishSourceRequirement(
      data.category,
      data.sourceReference,
    );
    if (sourceError) {
      return { ok: false as const, statusCode: 400 as const, message: sourceError };
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.aIKnowledgeBase.update({
      where: { id },
      data: {
        title: data.title,
        content: data.content,
        category: data.category,
        sourceReference: data.sourceReference,
        sourceUrl: data.sourceUrl,
        status: data.status,
        isDemo: data.isDemo,
      },
    });
    await writeAuditLog(tx, {
      actorId: actor.id,
      actorType: AuditActorType.ADMIN,
      action: AUDIT_ACTIONS.AI_KNOWLEDGE_UPDATED,
      entityType: "AIKnowledgeBase",
      entityId: id,
      before: { status: existing.status, category: existing.category },
      after: { status: data.status, category: data.category },
      ip: options.ip ?? null,
    });
  });

  return { ok: true as const };
}

export async function updateAiFaq(
  actor: CurrentUser | null,
  id: string,
  rawInput: unknown,
  options: { ip?: string | null } = {},
) {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false as const, statusCode: 403 as const, message: "Akses ditolak." };
  }

  const parsed = aiFaqInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      statusCode: 400 as const,
      message: parsed.error.issues[0]?.message ?? "Data FAQ tidak valid.",
    };
  }

  const existing = await prisma.aIFAQ.findUnique({ where: { id } });
  if (!existing) {
    return { ok: false as const, statusCode: 404 as const, message: "FAQ tidak ditemukan." };
  }

  const data = parsed.data;
  if (data.status === AIKnowledgeStatus.PUBLISHED) {
    const sourceError = validatePublishSourceRequirement(
      data.category,
      data.sourceReference,
    );
    if (sourceError) {
      return { ok: false as const, statusCode: 400 as const, message: sourceError };
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.aIFAQ.update({
      where: { id },
      data: {
        question: data.question,
        answer: data.answer,
        category: data.category,
        sourceReference: data.sourceReference,
        sortOrder: data.sortOrder,
        status: data.status,
        isDemo: data.isDemo,
      },
    });
    await writeAuditLog(tx, {
      actorId: actor.id,
      actorType: AuditActorType.ADMIN,
      action: AUDIT_ACTIONS.AI_FAQ_UPDATED,
      entityType: "AIFAQ",
      entityId: id,
      before: { status: existing.status, category: existing.category },
      after: { status: data.status, category: data.category },
      ip: options.ip ?? null,
    });
  });

  return { ok: true as const };
}
