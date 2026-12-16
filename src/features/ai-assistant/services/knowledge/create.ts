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
import {
  aiFaqInputSchema,
  aiKnowledgeInputSchema,
  validatePublishSourceRequirement,
} from "@/lib/validations/ai-knowledge";

export interface KnowledgeCreateRepository {
  createArticleInTx(input: {
    actorId: string;
    title: string;
    content: string;
    category: AIKnowledgeCategory;
    sourceReference: string | null;
    sourceUrl: string | null;
    status: AIKnowledgeStatus;
    isDemo: boolean;
    ip?: string | null;
  }): Promise<{ id: string }>;
  createFaqInTx(input: {
    actorId: string;
    question: string;
    answer: string;
    category: AIKnowledgeCategory;
    sourceReference: string | null;
    sortOrder: number;
    status: AIKnowledgeStatus;
    isDemo: boolean;
    ip?: string | null;
  }): Promise<{ id: string }>;
}

const prismaRepo: KnowledgeCreateRepository = {
  createArticleInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const created = await tx.aIKnowledgeBase.create({
        data: {
          title: input.title,
          content: input.content,
          category: input.category,
          sourceReference: input.sourceReference,
          sourceUrl: input.sourceUrl,
          status: input.status,
          isDemo: input.isDemo,
          createdById: input.actorId,
        },
        select: { id: true },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.AI_KNOWLEDGE_CREATED,
        entityType: "AIKnowledgeBase",
        entityId: created.id,
        after: {
          title: input.title,
          category: input.category,
          status: input.status,
          hasSource: Boolean(input.sourceReference),
        },
        ip: input.ip ?? null,
      });

      return created;
    }),
  createFaqInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const created = await tx.aIFAQ.create({
        data: {
          question: input.question,
          answer: input.answer,
          category: input.category,
          sourceReference: input.sourceReference,
          sortOrder: input.sortOrder,
          status: input.status,
          isDemo: input.isDemo,
        },
        select: { id: true },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.AI_FAQ_CREATED,
        entityType: "AIFAQ",
        entityId: created.id,
        after: {
          category: input.category,
          status: input.status,
          hasSource: Boolean(input.sourceReference),
        },
        ip: input.ip ?? null,
      });

      return created;
    }),
};

export async function createKnowledgeEntry(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: KnowledgeCreateRepository } = {},
) {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false as const, statusCode: 403 as const, message: "Akses ditolak." };
  }

  const parsed = aiKnowledgeInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      statusCode: 400 as const,
      message: parsed.error.issues[0]?.message ?? "Data knowledge base tidak valid.",
    };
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

  const repo = deps.repo ?? prismaRepo;
  const created = await repo.createArticleInTx({
    actorId: actor.id,
    ...data,
    ip: options.ip,
  });

  return { ok: true as const, id: created.id };
}

export async function createAiFaq(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: KnowledgeCreateRepository } = {},
) {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false as const, statusCode: 403 as const, message: "Akses ditolak." };
  }

  const parsed = aiFaqInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      statusCode: 400 as const,
      message: parsed.error.issues[0]?.message ?? "Data FAQ AI tidak valid.",
    };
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

  const repo = deps.repo ?? prismaRepo;
  const created = await repo.createFaqInTx({
    actorId: actor.id,
    ...data,
    ip: options.ip,
  });

  return { ok: true as const, id: created.id };
}
