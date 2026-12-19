import "server-only";
import { AuditActorType, ProgramStatus } from "@prisma/client";
import { z } from "zod";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { createNotification } from "@/features/notifications/services/notifications";
import { isActiveVerifiedOrganizer } from "@/features/organizers/services/organizer-profile";
import { canTransitionProgramStatus } from "@/features/programs/program-status";
import { ProgramStatusConflictError } from "@/features/programs/services/program-helpers";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";

const rejectReasonSchema = z
  .string()
  .trim()
  .min(10, "Alasan penolakan minimal 10 karakter.")
  .max(1000, "Alasan penolakan maksimal 1000 karakter.");

export interface ReviewProgramRecord {
  id: string;
  title: string;
  status: ProgramStatus;
  publishedAt: Date | null;
  organizerId?: string | null;
  organizerUserId: string | null;
  organizerVerifiedActive?: boolean;
}

export interface ReviewProgramRepository {
  findProgramById(programId: string): Promise<ReviewProgramRecord | null>;
  applyReviewInTx(input: {
    programId: string;
    fromStatus: ProgramStatus;
    toStatus: ProgramStatus;
    rejectionReason: string | null;
    publishedAt: Date | null;
    action: string;
    actorId: string;
    organizerUserId: string | null;
    notification: { type: string; title: string; body: string } | null;
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: ReviewProgramRepository = {
  async findProgramById(programId) {
    const row = await prisma.program.findUnique({
      where: { id: programId },
      select: {
        id: true,
        title: true,
        status: true,
        publishedAt: true,
        organizerId: true,
        organizer: {
          select: {
            userId: true,
            verificationStatus: true,
            user: { select: { isActive: true, role: true } },
          },
        },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      status: row.status,
      publishedAt: row.publishedAt,
      organizerId: row.organizerId,
      organizerUserId: row.organizer?.userId ?? null,
      organizerVerifiedActive: isActiveVerifiedOrganizer(row.organizer),
    };
  },
  applyReviewInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const updated = await tx.program.updateMany({
        where: { id: input.programId, status: input.fromStatus },
        data: {
          status: input.toStatus,
          rejectionReason: input.rejectionReason,
          ...(input.publishedAt ? { publishedAt: input.publishedAt } : {}),
        },
      });
      if (updated.count === 0) {
        throw new ProgramStatusConflictError();
      }

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: input.action,
        entityType: "Program",
        entityId: input.programId,
        before: { status: input.fromStatus },
        after: {
          status: input.toStatus,
          ...(input.rejectionReason ? { rejectionReason: input.rejectionReason } : {}),
        },
        ip: input.ip ?? null,
      });

      if (input.organizerUserId && input.notification) {
        await createNotification(tx, {
          userId: input.organizerUserId,
          type: input.notification.type,
          title: input.notification.title,
          body: input.notification.body,
        });
      }
    }),
};

export type ReviewProgramResult =
  | { ok: true; status: ProgramStatus }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string };

export async function approveProgram(
  actor: CurrentUser | null,
  programId: string,
  options: { activateImmediately?: boolean; ip?: string | null } = {},
  deps: { repo?: ReviewProgramRepository; now?: () => Date } = {},
): Promise<ReviewProgramResult> {
  if (!hasAdminPermission(actor, "VERIFIER_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Hanya verifikator admin yang dapat meninjau program." };
  }

  const repo = deps.repo ?? prismaRepo;
  const program = await repo.findProgramById(programId);
  if (!program) {
    return { ok: false, statusCode: 404, message: "Program tidak ditemukan." };
  }

  if (!canTransitionProgramStatus(program.status, ProgramStatus.APPROVED)) {
    return {
      ok: false,
      statusCode: 409,
      message: "Hanya program berstatus Menunggu Review yang dapat disetujui.",
    };
  }

  if (program.organizerId !== null && program.organizerVerifiedActive === false) {
    return {
      ok: false,
      statusCode: 409,
      message:
        "Organizer program belum terverifikasi atau akunnya tidak aktif. Verifikasi organizer terlebih dahulu.",
    };
  }

  const now = (deps.now ?? (() => new Date()))();
  const toStatus = options.activateImmediately
    ? ProgramStatus.ACTIVE
    : ProgramStatus.APPROVED;

  try {
    await repo.applyReviewInTx({
      programId: program.id,
      fromStatus: program.status,
      toStatus,
      rejectionReason: null,
      publishedAt: options.activateImmediately
        ? (program.publishedAt ?? now)
        : null,
      action: options.activateImmediately
        ? AUDIT_ACTIONS.PROGRAM_ACTIVATED
        : AUDIT_ACTIONS.PROGRAM_APPROVED,
      actorId: actor.id,
      organizerUserId: program.organizerUserId,
      notification: {
        type: options.activateImmediately ? "PROGRAM_ACTIVATED" : "PROGRAM_APPROVED",
        title: options.activateImmediately
          ? "Program Disetujui & Diaktifkan"
          : "Program Disetujui",
        body: options.activateImmediately
          ? `Program "${program.title}" telah disetujui dan kini aktif menerima donasi.`
          : `Program "${program.title}" telah disetujui dan siap diaktifkan oleh admin.`,
      },
      ip: options.ip,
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

  return { ok: true, status: toStatus };
}

export async function rejectProgram(
  actor: CurrentUser | null,
  programId: string,
  rawReason: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: ReviewProgramRepository } = {},
): Promise<ReviewProgramResult> {
  if (!hasAdminPermission(actor, "VERIFIER_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Hanya verifikator admin yang dapat menolak program." };
  }

  const parsedReason = rejectReasonSchema.safeParse(rawReason);
  if (!parsedReason.success) {
    return {
      ok: false,
      statusCode: 400,
      message:
        parsedReason.error.issues[0]?.message ?? "Alasan penolakan minimal 10 karakter.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const program = await repo.findProgramById(programId);
  if (!program) {
    return { ok: false, statusCode: 404, message: "Program tidak ditemukan." };
  }

  if (!canTransitionProgramStatus(program.status, ProgramStatus.REJECTED)) {
    return {
      ok: false,
      statusCode: 409,
      message: "Status program saat ini tidak dapat ditolak.",
    };
  }

  try {
    await repo.applyReviewInTx({
      programId: program.id,
      fromStatus: program.status,
      toStatus: ProgramStatus.REJECTED,
      rejectionReason: parsedReason.data,
      publishedAt: null,
      action: AUDIT_ACTIONS.PROGRAM_REJECTED,
      actorId: actor.id,
      organizerUserId: program.organizerUserId,
      notification: {
        type: "PROGRAM_REJECTED",
        title: "Program Perlu Revisi",
        body: `Program "${program.title}" ditolak dengan catatan: ${parsedReason.data}`,
      },
      ip: options.ip,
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

  return { ok: true, status: ProgramStatus.REJECTED };
}
