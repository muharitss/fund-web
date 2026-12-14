import "server-only";
import { AuditActorType, ProgramStatus } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { ProgramStatusConflictError } from "@/features/programs/services/program-helpers";
import { prisma } from "@/lib/db/prisma";
import { validateProgramForSubmission } from "@/lib/validations/program";

export interface SubmitProgramRecord {
  id: string;
  organizerId: string | null;
  status: ProgramStatus;
  coverImageUrl: string;
  description: string;
  targetAmount: { toString(): string };
}

export interface SubmitProgramRepository {
  findById(programId: string): Promise<SubmitProgramRecord | null>;
  transitionStatus(input: {
    programId: string;
    userId: string;
    fromStatus: ProgramStatus;
    toStatus: ProgramStatus;
    action: string;
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: SubmitProgramRepository = {
  findById: (programId) =>
    prisma.program.findUnique({
      where: { id: programId },
      select: {
        id: true,
        organizerId: true,
        status: true,
        coverImageUrl: true,
        description: true,
        targetAmount: true,
      },
    }),
  transitionStatus: (input) =>
    prisma.$transaction(async (tx) => {
      const updated = await tx.program.updateMany({
        where: { id: input.programId, status: input.fromStatus },
        data: {
          status: input.toStatus,
          rejectionReason:
            input.toStatus === ProgramStatus.DRAFT ? null : undefined,
        },
      });
      if (updated.count === 0) {
        throw new ProgramStatusConflictError();
      }
      await writeAuditLog(tx, {
        actorId: input.userId,
        actorType: AuditActorType.USER,
        action: input.action,
        entityType: "Program",
        entityId: input.programId,
        before: { status: input.fromStatus },
        after: { status: input.toStatus },
        ip: input.ip ?? null,
      });
    }),
};

export type SubmitProgramResult =
  | { ok: true }
  | {
      ok: false;
      statusCode: 400 | 403 | 404 | 409;
      message: string;
      errors?: string[];
    };

export async function submitProgramForReview(
  organizer: { id: string; userId: string },
  programId: string,
  context: { ip?: string | null } = {},
  deps: { repo?: SubmitProgramRepository } = {},
): Promise<SubmitProgramResult> {
  const repo = deps.repo ?? prismaRepo;
  const program = await repo.findById(programId);
  if (!program) {
    return { ok: false, statusCode: 404, message: "Program tidak ditemukan." };
  }
  if (program.organizerId !== organizer.id) {
    return {
      ok: false,
      statusCode: 403,
      message: "Anda tidak memiliki izin mengajukan program ini.",
    };
  }
  if (program.status !== ProgramStatus.DRAFT) {
    return {
      ok: false,
      statusCode: 409,
      message:
        program.status === ProgramStatus.REJECTED
          ? "Klik Revisi menjadi Draft terlebih dahulu sebelum mengajukan ulang."
          : "Hanya program berstatus Draft yang dapat diajukan untuk review.",
    };
  }

  const errors = validateProgramForSubmission(program);
  if (errors.length > 0) {
    return {
      ok: false,
      statusCode: 400,
      message: errors[0] ?? "Kelengkapan program belum terpenuhi.",
      errors,
    };
  }

  try {
    await repo.transitionStatus({
      programId: program.id,
      userId: organizer.userId,
      fromStatus: ProgramStatus.DRAFT,
      toStatus: ProgramStatus.PENDING,
      action: AUDIT_ACTIONS.PROGRAM_SUBMITTED,
      ip: context.ip,
    });
  } catch (error) {
    if (error instanceof ProgramStatusConflictError) {
      return {
        ok: false,
        statusCode: 409,
        message: "Status program sudah berubah. Muat ulang halaman dan coba lagi.",
      };
    }
    throw error;
  }

  return { ok: true };
}

export async function reopenRejectedProgram(
  organizer: { id: string; userId: string },
  programId: string,
  context: { ip?: string | null } = {},
  deps: { repo?: SubmitProgramRepository } = {},
): Promise<SubmitProgramResult> {
  const repo = deps.repo ?? prismaRepo;
  const program = await repo.findById(programId);
  if (!program) {
    return { ok: false, statusCode: 404, message: "Program tidak ditemukan." };
  }
  if (program.organizerId !== organizer.id) {
    return {
      ok: false,
      statusCode: 403,
      message: "Anda tidak memiliki izin merevisi program ini.",
    };
  }
  if (program.status !== ProgramStatus.REJECTED) {
    return {
      ok: false,
      statusCode: 409,
      message: "Hanya program berstatus Ditolak yang dapat dikembalikan ke Draft.",
    };
  }

  try {
    await repo.transitionStatus({
      programId: program.id,
      userId: organizer.userId,
      fromStatus: ProgramStatus.REJECTED,
      toStatus: ProgramStatus.DRAFT,
      action: AUDIT_ACTIONS.PROGRAM_REOPENED_TO_DRAFT,
      ip: context.ip,
    });
  } catch (error) {
    if (error instanceof ProgramStatusConflictError) {
      return {
        ok: false,
        statusCode: 409,
        message: "Status program sudah berubah. Muat ulang halaman dan coba lagi.",
      };
    }
    throw error;
  }

  return { ok: true };
}
