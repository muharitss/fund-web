import "server-only";
import {
  AIKnowledgeCategory,
  AIKnowledgeStatus,
  AuditActorType,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { validatePublishSourceRequirement } from "@/lib/validations/ai-knowledge";

export interface KnowledgePublishRepository {
  findKnowledgeById(id: string): Promise<{
    id: string;
    category: AIKnowledgeCategory;
    sourceReference: string | null;
    status: AIKnowledgeStatus;
  } | null>;
  publishKnowledgeInTx(input: {
    id: string;
    prevStatus: AIKnowledgeStatus;
    actorId: string;
    ip?: string | null;
  }): Promise<void>;
  findFaqById(id: string): Promise<{
    id: string;
    category: AIKnowledgeCategory;
    sourceReference: string | null;
    status: AIKnowledgeStatus;
  } | null>;
  publishFaqInTx(input: {
    id: string;
    prevStatus: AIKnowledgeStatus;
    actorId: string;
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: KnowledgePublishRepository = {
  findKnowledgeById: (id) =>
    prisma.aIKnowledgeBase.findUnique({
      where: { id },
      select: { id: true, category: true, sourceReference: true, status: true },
    }),
  publishKnowledgeInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.aIKnowledgeBase.update({
        where: { id: input.id },
        data: { status: AIKnowledgeStatus.PUBLISHED },
      });
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.AI_KNOWLEDGE_PUBLISHED,
        entityType: "AIKnowledgeBase",
        entityId: input.id,
        before: { status: input.prevStatus },
        after: { status: AIKnowledgeStatus.PUBLISHED },
        ip: input.ip ?? null,
      });
    }),
  findFaqById: (id) =>
    prisma.aIFAQ.findUnique({
      where: { id },
      select: { id: true, category: true, sourceReference: true, status: true },
    }),
  publishFaqInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.aIFAQ.update({
        where: { id: input.id },
        data: { status: AIKnowledgeStatus.PUBLISHED },
      });
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.AI_FAQ_PUBLISHED,
        entityType: "AIFAQ",
        entityId: input.id,
        before: { status: input.prevStatus },
        after: { status: AIKnowledgeStatus.PUBLISHED },
        ip: input.ip ?? null,
      });
    }),
};

export async function publishKnowledgeEntry(
  actor: CurrentUser | null,
  id: string,
  options: { ip?: string | null } = {},
  deps: { repo?: KnowledgePublishRepository } = {},
) {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false as const, statusCode: 403 as const, message: "Akses ditolak." };
  }
  const repo = deps.repo ?? prismaRepo;
  const entry = await repo.findKnowledgeById(id);
  if (!entry) {
    return { ok: false as const, statusCode: 404 as const, message: "Entri tidak ditemukan." };
  }
  const sourceError = validatePublishSourceRequirement(
    entry.category,
    entry.sourceReference,
  );
  if (sourceError) {
    return { ok: false as const, statusCode: 400 as const, message: sourceError };
  }
  await repo.publishKnowledgeInTx({
    id,
    prevStatus: entry.status,
    actorId: actor.id,
    ip: options.ip,
  });
  return { ok: true as const };
}

export async function publishAiFaq(
  actor: CurrentUser | null,
  id: string,
  options: { ip?: string | null } = {},
  deps: { repo?: KnowledgePublishRepository } = {},
) {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false as const, statusCode: 403 as const, message: "Akses ditolak." };
  }
  const repo = deps.repo ?? prismaRepo;
  const faq = await repo.findFaqById(id);
  if (!faq) {
    return { ok: false as const, statusCode: 404 as const, message: "FAQ tidak ditemukan." };
  }
  const sourceError = validatePublishSourceRequirement(
    faq.category,
    faq.sourceReference,
  );
  if (sourceError) {
    return { ok: false as const, statusCode: 400 as const, message: sourceError };
  }
  await repo.publishFaqInTx({
    id,
    prevStatus: faq.status,
    actorId: actor.id,
    ip: options.ip,
  });
  return { ok: true as const };
}
