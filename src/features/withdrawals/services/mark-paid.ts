import "server-only";
import {
  AuditActorType,
  FundType,
  LedgerEntryType,
  ProgramCategoryType,
  Role,
  WithdrawalStatus,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { recordLedgerEntry } from "@/features/ledger/services/record-ledger-entry";
import { createNotification } from "@/features/notifications/services/notifications";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { markWithdrawalPaidSchema } from "@/lib/validations/withdrawal";
import { canTransitionWithdrawalStatus } from "../withdrawal-status";

export interface MarkPaidWithdrawalRecord {
  id: string;
  programId: string;
  programTitle: string;
  programCategoryType?: ProgramCategoryType;
  organizerUserId: string;
  amount: string;
  status: WithdrawalStatus;
  reviewedById: string | null;
}

export interface MarkPaidRepository {
  findById(withdrawalId: string): Promise<MarkPaidWithdrawalRecord | null>;
  countActiveAdmins(): Promise<number>;
  markPaidInTx(input: {
    withdrawalId: string;
    programId: string;
    programTitle: string;
    programCategoryType?: ProgramCategoryType;
    organizerUserId: string;
    amount: string;
    transferReference: string;
    paidAt: Date;
    actorId: string;
    singleAdminOverride: boolean;
    ip?: string | null;
  }): Promise<{ applied: boolean }>;
}

const prismaRepo: MarkPaidRepository = {
  async findById(withdrawalId) {
    const row = await prisma.withdrawal.findUnique({
      where: { id: withdrawalId },
      select: {
        id: true,
        programId: true,
        amount: true,
        status: true,
        reviewedById: true,
        program: {
          select: {
            title: true,
            category: { select: { type: true } },
          },
        },
        organizer: { select: { userId: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      programId: row.programId,
      programTitle: row.program.title,
      programCategoryType: row.program.category.type,
      organizerUserId: row.organizer.userId,
      amount: row.amount.toString(),
      status: row.status,
      reviewedById: row.reviewedById,
    };
  },
  countActiveAdmins: () =>
    prisma.user.count({ where: { role: Role.ADMIN, isActive: true } }),
  markPaidInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const updated = await tx.withdrawal.updateMany({
        where: {
          id: input.withdrawalId,
          status: WithdrawalStatus.APPROVED,
        },
        data: {
          status: WithdrawalStatus.PAID,
          paidById: input.actorId,
          paidAt: input.paidAt,
          transferReference: input.transferReference,
        },
      });

      if (updated.count !== 1) {
        return { applied: false };
      }

      const fundType =
        input.programCategoryType === ProgramCategoryType.ZAKAT
          ? FundType.ZAKAT
          : FundType.DONATION;

      await recordLedgerEntry(tx, {
        entryType: LedgerEntryType.WITHDRAWAL_OUT,
        fundType,
        amount: input.amount,
        programId: input.programId,
        referenceType: "WITHDRAWAL",
        referenceId: input.withdrawalId,
        description: `Pencairan dana "${input.programTitle}" (Ref: ${input.transferReference})`,
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.WITHDRAWAL_MARKED_PAID,
        entityType: "Withdrawal",
        entityId: input.withdrawalId,
        before: { status: WithdrawalStatus.APPROVED },
        after: {
          status: WithdrawalStatus.PAID,
          transferReference: input.transferReference,
          paidAt: input.paidAt.toISOString(),
          singleAdminOverride: input.singleAdminOverride,
        },
        ip: input.ip ?? null,
      });

      await createNotification(tx, {
        userId: input.organizerUserId,
        type: "WITHDRAWAL_PAID",
        title: "Dana Pencairan Telah Ditransfer",
        body: `Dana sebesar Rp ${input.amount} untuk "${input.programTitle}" telah ditransfer (Ref: ${input.transferReference}).`,
      });

      return { applied: true };
    }),
};

export type MarkPaidResult =
  | { ok: true }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string };

export async function markWithdrawalPaid(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null; enforceDualControl?: boolean } = {},
  deps: { repo?: MarkPaidRepository } = {},
): Promise<MarkPaidResult> {
  if (!hasAdminPermission(actor, "FINANCE_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin keuangan yang dapat menandai pencairan sebagai lunas.",
    };
  }

  const parsed = markWithdrawalPaidSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data bukti transfer tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const target = await repo.findById(parsed.data.withdrawalId);
  if (!target) {
    return { ok: false, statusCode: 404, message: "Pencairan tidak ditemukan." };
  }

  if (!canTransitionWithdrawalStatus(target.status, WithdrawalStatus.PAID)) {
    return {
      ok: false,
      statusCode: 409,
      message: "Hanya pencairan berstatus Disetujui yang dapat ditandai lunas.",
    };
  }

  const enforceDual =
    options.enforceDualControl ??
    process.env.WITHDRAWAL_ENFORCE_DUAL_CONTROL !== "false";
  let singleAdminOverride = false;
  if (target.reviewedById && target.reviewedById === actor.id) {
    const activeAdmins = await repo.countActiveAdmins();
    if (enforceDual && activeAdmins > 1) {
      return {
        ok: false,
        statusCode: 409,
        message:
          "Pemisahan tugas: admin yang menyetujui pencairan berbeda dengan admin yang menandai transfer lunas.",
      };
    }
    singleAdminOverride = true;
  }

  const result = await repo.markPaidInTx({
    withdrawalId: target.id,
    programId: target.programId,
    programTitle: target.programTitle,
    programCategoryType: target.programCategoryType,
    organizerUserId: target.organizerUserId,
    amount: target.amount,
    transferReference: parsed.data.transferReference,
    paidAt: parsed.data.paidAt,
    actorId: actor.id,
    singleAdminOverride,
    ip: options.ip,
  });

  if (!result.applied) {
    return {
      ok: false,
      statusCode: 409,
      message: "Pencairan sudah diproses oleh permintaan lain.",
    };
  }

  return { ok: true };
}
