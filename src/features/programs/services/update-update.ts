import "server-only";
import { AuditActorType, ProgramStatus } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { prisma } from "@/lib/db/prisma";
import { sanitizeHtml } from "@/lib/utils/sanitize";
import { programUpdateSchema } from "@/lib/validations/program-update";

export interface EditableUpdateRecord {
  id: string;
  programId: string;
  title: string;
  content: string;
  programOrganizerId: string | null;
  programStatus: ProgramStatus;
}

export interface UpdateProgramUpdateRepository {
  findById(updateId: string): Promise<EditableUpdateRecord | null>;
  updateInTx(input: {
    updateId: string;
    userId: string;
    title: string;
    content: string;
    publishedAt?: Date;
    prevTitle: string;
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: UpdateProgramUpdateRepository = {
  findById: async (updateId) => {
    const row = await prisma.programUpdate.findUnique({
      where: { id: updateId },
      select: {
        id: true,
        programId: true,
        title: true,
        content: true,
        program: {
          select: { organizerId: true, status: true },
        },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      programId: row.programId,
      title: row.title,
      content: row.content,
      programOrganizerId: row.program.organizerId,
      programStatus: row.program.status,
    };
  },
  updateInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.programUpdate.update({
        where: { id: input.updateId },
        data: {
          title: input.title,
          content: input.content,
          ...(input.publishedAt ? { publishedAt: input.publishedAt } : {}),
        },
      });
      await writeAuditLog(tx, {
        actorId: input.userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.PROGRAM_UPDATE_EDITED,
        entityType: "ProgramUpdate",
        entityId: input.updateId,
        before: { title: input.prevTitle },
        after: { title: input.title },
        ip: input.ip ?? null,
      });
    }),
};

export type EditProgramUpdateResult =
  | { ok: true }
  | {
      ok: false;
      statusCode: 400 | 403 | 404 | 409;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export async function updateProgramUpdate(
  organizer: { id: string; userId: string },
  updateId: string,
  rawInput: unknown,
  context: { ip?: string | null } = {},
  deps: { repo?: UpdateProgramUpdateRepository } = {},
): Promise<EditProgramUpdateResult> {
  const repo = deps.repo ?? prismaRepo;
  const existing = await repo.findById(updateId);
  if (!existing) {
    return { ok: false, statusCode: 404, message: "Kabar program tidak ditemukan." };
  }
  if (existing.programOrganizerId !== organizer.id) {
    return {
      ok: false,
      statusCode: 403,
      message: "Anda tidak memiliki izin mengubah kabar program ini.",
    };
  }
  if (
    existing.programStatus !== ProgramStatus.ACTIVE &&
    existing.programStatus !== ProgramStatus.COMPLETED
  ) {
    return {
      ok: false,
      statusCode: 409,
      message: "Kabar hanya dapat diubah pada program yang aktif atau selesai.",
    };
  }

  const parsed = programUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      statusCode: 400,
      message: "Data kabar belum valid.",
      fieldErrors,
    };
  }

  await repo.updateInTx({
    updateId: existing.id,
    userId: organizer.userId,
    title: parsed.data.title,
    content: sanitizeHtml(parsed.data.content),
    publishedAt: parsed.data.publishedAt
      ? new Date(parsed.data.publishedAt)
      : undefined,
    prevTitle: existing.title,
    ip: context.ip,
  });

  return { ok: true };
}
