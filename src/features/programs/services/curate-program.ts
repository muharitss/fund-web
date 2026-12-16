import "server-only";
import { AuditActorType } from "@prisma/client";
import { z } from "zod";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { slugifyTitle } from "@/lib/utils/slug";

export const curateProgramInputSchema = z
  .object({
    programId: z.string().trim().min(1).max(64),
    isUrgent: z.boolean(),
    heroOrder: z.number().int().min(1).max(20).nullable(),
    tagIds: z.array(z.string().trim().min(1).max(64)).max(10).default([]),
  })
  .strict();

export const campaignTagInputSchema = z
  .object({
    id: z.string().trim().min(1).max(64).optional(),
    name: z
      .string()
      .trim()
      .min(2, "Nama tag minimal 2 karakter.")
      .max(40, "Nama tag maksimal 40 karakter."),
    slug: z
      .string()
      .trim()
      .max(50)
      .optional()
      .transform((val) => (val ? slugifyTitle(val) : undefined)),
    isActive: z.boolean().default(true),
    sortOrder: z.coerce.number().int().min(0).max(100).default(0),
  })
  .strict();

export interface ProgramCurationRepository {
  findProgramCurationTarget(programId: string): Promise<{
    id: string;
    isUrgent: boolean;
    heroOrder: number | null;
    tagIds: string[];
  } | null>;
  countExistingTags(tagIds: string[]): Promise<number>;
  saveProgramCurationInTx(input: {
    programId: string;
    actorId: string;
    before: { isUrgent: boolean; heroOrder: number | null; tagIds: string[] };
    after: { isUrgent: boolean; heroOrder: number | null; tagIds: string[] };
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: ProgramCurationRepository = {
  async findProgramCurationTarget(programId) {
    const row = await prisma.program.findUnique({
      where: { id: programId },
      select: {
        id: true,
        isUrgent: true,
        heroOrder: true,
        campaignTags: { select: { tagId: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      isUrgent: row.isUrgent,
      heroOrder: row.heroOrder,
      tagIds: row.campaignTags.map((item) => item.tagId),
    };
  },
  countExistingTags: (tagIds) =>
    tagIds.length === 0
      ? Promise.resolve(0)
      : prisma.campaignTag.count({ where: { id: { in: tagIds } } }),
  saveProgramCurationInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.program.update({
        where: { id: input.programId },
        data: {
          isUrgent: input.after.isUrgent,
          heroOrder: input.after.heroOrder,
        },
      });
      await tx.programCampaignTag.deleteMany({
        where: { programId: input.programId },
      });
      if (input.after.tagIds.length > 0) {
        await tx.programCampaignTag.createMany({
          data: input.after.tagIds.map((tagId) => ({
            programId: input.programId,
            tagId,
          })),
          skipDuplicates: true,
        });
      }
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.PROGRAM_CURATION_UPDATED,
        entityType: "Program",
        entityId: input.programId,
        before: input.before,
        after: input.after,
        ip: input.ip ?? null,
      });
    }),
};

export async function updateProgramCuration(
  actor: CurrentUser | null,
  rawInput: unknown,
  context: { ip?: string | null } = {},
  deps: { repo?: ProgramCurationRepository } = {},
): Promise<
  | { ok: true }
  | { ok: false; statusCode: 400 | 403 | 404; message: string }
> {
  if (!hasAdminPermission(actor, "VERIFIER_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang dapat mengatur kurasi program.",
    };
  }

  const parsed = curateProgramInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data kurasi tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const target = await repo.findProgramCurationTarget(parsed.data.programId);
  if (!target) {
    return { ok: false, statusCode: 404, message: "Program tidak ditemukan." };
  }

  const uniqueTagIds = Array.from(new Set(parsed.data.tagIds));
  if (uniqueTagIds.length > 0) {
    const existingCount = await repo.countExistingTags(uniqueTagIds);
    if (existingCount !== uniqueTagIds.length) {
      return {
        ok: false,
        statusCode: 400,
        message: "Sebagian tag tematik tidak ditemukan.",
      };
    }
  }

  await repo.saveProgramCurationInTx({
    programId: target.id,
    actorId: actor.id,
    before: {
      isUrgent: target.isUrgent,
      heroOrder: target.heroOrder,
      tagIds: target.tagIds,
    },
    after: {
      isUrgent: parsed.data.isUrgent,
      heroOrder: parsed.data.heroOrder,
      tagIds: uniqueTagIds,
    },
    ip: context.ip,
  });

  return { ok: true };
}

export async function listCampaignTags(activeOnly = false) {
  return prisma.campaignTag.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      isActive: true,
      sortOrder: true,
    },
  });
}

export async function saveCampaignTag(
  actor: CurrentUser | null,
  rawInput: unknown,
  context: { ip?: string | null } = {},
): Promise<
  | { ok: true; tagId: string }
  | { ok: false; statusCode: 400 | 403 | 409; message: string }
> {
  if (!hasAdminPermission(actor, "VERIFIER_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang dapat mengelola tag tematik.",
    };
  }

  const parsed = campaignTagInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data tag tidak valid.",
    };
  }

  const slug = parsed.data.slug || slugifyTitle(parsed.data.name);
  const conflict = await prisma.campaignTag.findFirst({
    where: {
      slug,
      ...(parsed.data.id ? { id: { not: parsed.data.id } } : {}),
    },
    select: { id: true },
  });
  if (conflict) {
    return {
      ok: false,
      statusCode: 409,
      message: `Slug tag "${slug}" sudah digunakan.`,
    };
  }

  const saved = await prisma.$transaction(async (tx) => {
    const row = parsed.data.id
      ? await tx.campaignTag.update({
          where: { id: parsed.data.id },
          data: {
            name: parsed.data.name,
            slug,
            isActive: parsed.data.isActive,
            sortOrder: parsed.data.sortOrder,
          },
          select: { id: true, slug: true, name: true, isActive: true },
        })
      : await tx.campaignTag.create({
          data: {
            name: parsed.data.name,
            slug,
            isActive: parsed.data.isActive,
            sortOrder: parsed.data.sortOrder,
          },
          select: { id: true, slug: true, name: true, isActive: true },
        });

    await writeAuditLog(tx, {
      actorId: actor.id,
      actorType: AuditActorType.ADMIN,
      action: AUDIT_ACTIONS.CAMPAIGN_TAG_SAVED,
      entityType: "CampaignTag",
      entityId: row.id,
      after: row,
      ip: context.ip ?? null,
    });
    return row;
  });

  return { ok: true, tagId: saved.id };
}
