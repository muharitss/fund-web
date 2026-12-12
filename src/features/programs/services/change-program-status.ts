import "server-only";
import {
  AuditActorType,
  DonationStatus,
  Prisma,
  ProgramStatus,
  Role,
} from "@prisma/client";
import { z } from "zod";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { createNotification } from "@/features/notifications/services/notifications";
import {
  canTransitionProgramStatus,
  requiresReasonForProgramTransition,
} from "@/features/programs/program-status";
import type { CurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

const changeStatusInputSchema = z.object({
  programId: z.string().trim().min(1),
  nextStatus: z.nativeEnum(ProgramStatus),
  reason: z.string().trim().max(1000).optional(),
});

export interface ChangeProgramStatusRepository {
  findById(programId: string): Promise<{
    id: string;
    title: string;
    status: ProgramStatus;
    publishedAt: Date | null;
    organizerUserId: string | null;
  } | null>;
  applyStatusChangeInTx(input: {
    programId: string;
    fromStatus: ProgramStatus;
    toStatus: ProgramStatus;
    publishedAt: Date | null;
    reason?: string;
    action: string;
    actorId: string;
    organizerUserId: string | null;
    notification: { type: string; title: string; body: string } | null;
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: ChangeProgramStatusRepository = {
  async findById(programId) {
    const row = await prisma.program.findUnique({
      where: { id: programId },
      select: {
        id: true,
        title: true,
        status: true,
        publishedAt: true,
        organizer: { select: { userId: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      status: row.status,
      publishedAt: row.publishedAt,
      organizerUserId: row.organizer?.userId ?? null,
    };
  },
  applyStatusChangeInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.program.update({
        where: { id: input.programId },
        data: {
          status: input.toStatus,
          ...(input.publishedAt ? { publishedAt: input.publishedAt } : {}),
        },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: input.action,
        entityType: "Program",
        entityId: input.programId,
        before: { status: input.fromStatus },
        after: {
          status: input.toStatus,
          ...(input.reason ? { reason: input.reason } : {}),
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

function resolveActionName(
  from: ProgramStatus,
  to: ProgramStatus,
): string {
  if (to === ProgramStatus.ACTIVE) {
    return from === ProgramStatus.SUSPENDED
      ? AUDIT_ACTIONS.PROGRAM_RESTORED
      : AUDIT_ACTIONS.PROGRAM_ACTIVATED;
  }
  if (to === ProgramStatus.SUSPENDED) return AUDIT_ACTIONS.PROGRAM_SUSPENDED;
  if (to === ProgramStatus.COMPLETED) return AUDIT_ACTIONS.PROGRAM_COMPLETED;
  return AUDIT_ACTIONS.PROGRAM_UPDATED;
}

export type ChangeStatusResult =
  | { ok: true; status: ProgramStatus }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string };

export async function changeProgramStatus(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: ChangeProgramStatusRepository; now?: () => Date } = {},
): Promise<ChangeStatusResult> {
  if (!actor || actor.role !== Role.ADMIN) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang dapat mengubah status program.",
    };
  }

  const parsed = changeStatusInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, statusCode: 400, message: "Permintaan perubahan status tidak valid." };
  }

  const { programId, nextStatus, reason } = parsed.data;
  if (requiresReasonForProgramTransition(nextStatus) && (!reason || reason.length < 10)) {
    return {
      ok: false,
      statusCode: 400,
      message: "Alasan wajib diisi minimal 10 karakter.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const program = await repo.findById(programId);
  if (!program) {
    return { ok: false, statusCode: 404, message: "Program tidak ditemukan." };
  }

  if (!canTransitionProgramStatus(program.status, nextStatus)) {
    return {
      ok: false,
      statusCode: 409,
      message: `Transisi status dari ${program.status} ke ${nextStatus} tidak diizinkan.`,
    };
  }

  const now = (deps.now ?? (() => new Date()))();
  const action = resolveActionName(program.status, nextStatus);
  const notificationBodyByStatus: Partial<Record<ProgramStatus, { title: string; body: string }>> = {
    ACTIVE: {
      title:
        program.status === ProgramStatus.SUSPENDED
          ? "Program Dipulihkan"
          : "Program Diaktifkan",
      body: `Program "${program.title}" kini berstatus Aktif.`,
    },
    SUSPENDED: {
      title: "Program Ditangguhkan",
      body: `Program "${program.title}" ditangguhkan oleh admin. Alasan: ${reason}`,
    },
    COMPLETED: {
      title: "Program Ditutup (Selesai)",
      body: `Program "${program.title}" telah ditandai Selesai oleh admin.`,
    },
  };

  await repo.applyStatusChangeInTx({
    programId: program.id,
    fromStatus: program.status,
    toStatus: nextStatus,
    publishedAt:
      nextStatus === ProgramStatus.ACTIVE ? (program.publishedAt ?? now) : null,
    reason,
    action,
    actorId: actor.id,
    organizerUserId: program.organizerUserId,
    notification: notificationBodyByStatus[nextStatus]
      ? {
          type: action,
          ...notificationBodyByStatus[nextStatus]!,
        }
      : null,
    ip: options.ip,
  });

  return { ok: true, status: nextStatus };
}

export async function toggleProgramFeatured(
  actor: CurrentUser | null,
  programId: string,
  isFeatured: boolean,
  options: { ip?: string | null } = {},
): Promise<{ ok: true } | { ok: false; statusCode: 403 | 404; message: string }> {
  if (!actor || actor.role !== Role.ADMIN) {
    return { ok: false, statusCode: 403, message: "Akses ditolak." };
  }

  const existing = await prisma.program.findUnique({
    where: { id: programId },
    select: { id: true, isFeatured: true },
  });
  if (!existing) {
    return { ok: false, statusCode: 404, message: "Program tidak ditemukan." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.program.update({
      where: { id: programId },
      data: { isFeatured },
    });
    await writeAuditLog(tx, {
      actorId: actor.id,
      actorType: AuditActorType.ADMIN,
      action: AUDIT_ACTIONS.PROGRAM_FEATURED_CHANGED,
      entityType: "Program",
      entityId: programId,
      before: { isFeatured: existing.isFeatured },
      after: { isFeatured },
      ip: options.ip ?? null,
    });
  });

  return { ok: true };
}

export async function setProgramUpdateHidden(
  actor: CurrentUser | null,
  updateId: string,
  isHidden: boolean,
  reason?: string,
  options: { ip?: string | null } = {},
): Promise<{ ok: true; programId: string } | { ok: false; statusCode: 403 | 404; message: string }> {
  if (!actor || actor.role !== Role.ADMIN) {
    return { ok: false, statusCode: 403, message: "Akses ditolak." };
  }

  const existing = await prisma.programUpdate.findUnique({
    where: { id: updateId },
    select: { id: true, programId: true, isHidden: true, title: true },
  });
  if (!existing) {
    return { ok: false, statusCode: 404, message: "Kabar program tidak ditemukan." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.programUpdate.update({
      where: { id: updateId },
      data: { isHidden },
    });
    await writeAuditLog(tx, {
      actorId: actor.id,
      actorType: AuditActorType.ADMIN,
      action: AUDIT_ACTIONS.PROGRAM_UPDATE_MODERATED,
      entityType: "ProgramUpdate",
      entityId: updateId,
      before: { isHidden: existing.isHidden },
      after: { isHidden, reason: reason?.trim() || null },
      ip: options.ip ?? null,
    });
  });

  return { ok: true, programId: existing.programId };
}

export async function listAdminPrograms(params: {
  q?: string;
  status?: ProgramStatus;
  categoryId?: string;
  organizerId?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const where: Prisma.ProgramWhereInput = {};

  if (params.status) where.status = params.status;
  if (params.categoryId) where.categoryId = params.categoryId;
  if (params.organizerId) where.organizerId = params.organizerId;
  if (params.q?.trim()) {
    where.OR = [
      { title: { contains: params.q.trim(), mode: "insensitive" } },
      { slug: { contains: params.q.trim(), mode: "insensitive" } },
    ];
  }

  const [total, items, categories, organizers] = await Promise.all([
    prisma.program.count({ where }),
    prisma.program.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        slug: true,
        title: true,
        status: true,
        isFeatured: true,
        targetAmount: true,
        collectedAmount: true,
        donorCount: true,
        createdAt: true,
        category: { select: { id: true, name: true } },
        organizer: { select: { id: true, name: true } },
      },
    }),
    prisma.programCategory.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true },
    }),
    prisma.organizerProfile.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return {
    items: items.map((item) => ({
      ...item,
      targetAmount: item.targetAmount.toString(),
      collectedAmount: item.collectedAmount.toString(),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    categories,
    organizers,
  };
}

export async function getAdminProgramDetail(programId: string) {
  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: {
      category: { select: { id: true, name: true, type: true } },
      organizer: {
        select: {
          id: true,
          name: true,
          type: true,
          phone: true,
          verificationStatus: true,
          user: { select: { id: true, name: true, email: true } },
          documents: {
            select: {
              id: true,
              docType: true,
              mimeType: true,
              sizeBytes: true,
              createdAt: true,
            },
          },
        },
      },
      updates: {
        orderBy: { publishedAt: "desc" },
        select: {
          id: true,
          title: true,
          content: true,
          isHidden: true,
          publishedAt: true,
        },
      },
    },
  });

  if (!program) return null;

  const [paidStats, statusLogs] = await Promise.all([
    prisma.donation.aggregate({
      where: { programId, status: DonationStatus.PAID },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.auditLog.findMany({
      where: { entityType: "Program", entityId: programId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        action: true,
        actorId: true,
        before: true,
        after: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    ...program,
    targetAmount: program.targetAmount.toString(),
    collectedAmount: program.collectedAmount.toString(),
    paidSum: paidStats._sum.amount?.toString() ?? "0",
    paidCount: paidStats._count._all,
    statusLogs,
  };
}
