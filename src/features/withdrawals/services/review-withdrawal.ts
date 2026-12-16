import "server-only";
import { AuditActorType, WithdrawalStatus } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { createNotification } from "@/features/notifications/services/notifications";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { rejectWithdrawalSchema } from "@/lib/validations/withdrawal";
import { canTransitionWithdrawalStatus } from "../withdrawal-status";

export interface ReviewWithdrawalRepository {
  findById(withdrawalId: string): Promise<{
    id: string;
    status: WithdrawalStatus;
    amount: string;
    programTitle: string;
    organizerUserId: string;
  } | null>;
  approveInTx(input: {
    withdrawalId: string;
    fromStatus: WithdrawalStatus;
    actorId: string;
    reviewedAt: Date;
    organizerUserId: string;
    programTitle: string;
    amount: string;
    ip?: string | null;
  }): Promise<{ applied: boolean }>;
  rejectInTx(input: {
    withdrawalId: string;
    fromStatus: WithdrawalStatus;
    reason: string;
    actorId: string;
    reviewedAt: Date;
    organizerUserId: string;
    programTitle: string;
    ip?: string | null;
  }): Promise<{ applied: boolean }>;
}

const prismaRepo: ReviewWithdrawalRepository = {
  async findById(withdrawalId) {
    const row = await prisma.withdrawal.findUnique({
      where: { id: withdrawalId },
      select: {
        id: true,
        status: true,
        amount: true,
        program: { select: { title: true } },
        organizer: { select: { userId: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      status: row.status,
      amount: row.amount.toString(),
      programTitle: row.program.title,
      organizerUserId: row.organizer.userId,
    };
  },
  approveInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const updated = await tx.withdrawal.updateMany({
        where: {
          id: input.withdrawalId,
          status: WithdrawalStatus.PENDING,
        },
        data: {
          status: WithdrawalStatus.APPROVED,
          reviewedById: input.actorId,
          reviewedAt: input.reviewedAt,
          rejectionReason: null,
        },
      });
      if (updated.count !== 1) {
        return { applied: false };
      }

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.WITHDRAWAL_APPROVED,
        entityType: "Withdrawal",
        entityId: input.withdrawalId,
        before: { status: input.fromStatus },
        after: { status: WithdrawalStatus.APPROVED },
        ip: input.ip ?? null,
      });

      await createNotification(tx, {
        userId: input.organizerUserId,
        type: "WITHDRAWAL_APPROVED",
        title: "Pengajuan Pencairan Disetujui",
        body: `Pengajuan pencairan Rp ${input.amount} untuk "${input.programTitle}" telah disetujui dan menunggu transfer oleh tim keuangan.`,
      });

      return { applied: true };
    }),
  rejectInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const updated = await tx.withdrawal.updateMany({
        where: {
          id: input.withdrawalId,
          status: WithdrawalStatus.PENDING,
        },
        data: {
          status: WithdrawalStatus.REJECTED,
          rejectionReason: input.reason,
          reviewedById: input.actorId,
          reviewedAt: input.reviewedAt,
        },
      });
      if (updated.count !== 1) {
        return { applied: false };
      }

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.WITHDRAWAL_REJECTED,
        entityType: "Withdrawal",
        entityId: input.withdrawalId,
        before: { status: input.fromStatus },
        after: { status: WithdrawalStatus.REJECTED, rejectionReason: input.reason },
        ip: input.ip ?? null,
      });

      await createNotification(tx, {
        userId: input.organizerUserId,
        type: "WITHDRAWAL_REJECTED",
        title: "Pengajuan Pencairan Ditolak",
        body: `Pengajuan pencairan untuk "${input.programTitle}" ditolak: ${input.reason}`,
      });

      return { applied: true };
    }),
};

export type ReviewWithdrawalResult =
  | { ok: true }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string };

export async function approveWithdrawal(
  actor: CurrentUser | null,
  withdrawalId: string,
  options: { ip?: string | null } = {},
  deps: { repo?: ReviewWithdrawalRepository; now?: () => Date } = {},
): Promise<ReviewWithdrawalResult> {
  if (!hasAdminPermission(actor, "FINANCE_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Hanya admin keuangan yang dapat menyetujui pencairan." };
  }

  const repo = deps.repo ?? prismaRepo;
  const target = await repo.findById(withdrawalId);
  if (!target) {
    return { ok: false, statusCode: 404, message: "Pencairan tidak ditemukan." };
  }

  if (!canTransitionWithdrawalStatus(target.status, WithdrawalStatus.APPROVED)) {
    return {
      ok: false,
      statusCode: 409,
      message: "Hanya pencairan berstatus Menunggu yang dapat disetujui.",
    };
  }

  const result = await repo.approveInTx({
    withdrawalId: target.id,
    fromStatus: target.status,
    actorId: actor.id,
    reviewedAt: (deps.now ?? (() => new Date()))(),
    organizerUserId: target.organizerUserId,
    programTitle: target.programTitle,
    amount: target.amount,
    ip: options.ip,
  });

  if (!result.applied) {
    return {
      ok: false,
      statusCode: 409,
      message: "Pengajuan pencairan sudah diproses oleh permintaan lain.",
    };
  }

  return { ok: true };
}

export async function rejectWithdrawal(
  actor: CurrentUser | null,
  withdrawalId: string,
  rawReason: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: ReviewWithdrawalRepository; now?: () => Date } = {},
): Promise<ReviewWithdrawalResult> {
  if (!hasAdminPermission(actor, "FINANCE_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Hanya admin keuangan yang dapat menolak pencairan." };
  }

  const parsed = rejectWithdrawalSchema.safeParse({
    withdrawalId,
    reason: rawReason,
  });
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Alasan penolakan minimal 10 karakter.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const target = await repo.findById(withdrawalId);
  if (!target) {
    return { ok: false, statusCode: 404, message: "Pencairan tidak ditemukan." };
  }

  if (!canTransitionWithdrawalStatus(target.status, WithdrawalStatus.REJECTED)) {
    return {
      ok: false,
      statusCode: 409,
      message: "Hanya pencairan berstatus Menunggu yang dapat ditolak.",
    };
  }

  const result = await repo.rejectInTx({
    withdrawalId: target.id,
    fromStatus: target.status,
    reason: parsed.data.reason,
    actorId: actor.id,
    reviewedAt: (deps.now ?? (() => new Date()))(),
    organizerUserId: target.organizerUserId,
    programTitle: target.programTitle,
    ip: options.ip,
  });

  if (!result.applied) {
    return {
      ok: false,
      statusCode: 409,
      message: "Pengajuan pencairan sudah diproses oleh permintaan lain.",
    };
  }

  return { ok: true };
}
