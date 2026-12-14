import "server-only";
import {
  AuditActorType,
  ProgramStatus,
  Role,
  VerificationStatus,
  WithdrawalStatus,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { requestWithdrawalSchema } from "@/lib/validations/withdrawal";
import { canTransitionWithdrawalStatus } from "../withdrawal-status";
import {
  getProgramAvailableBalance,
  toMoneyCents,
} from "./get-available-balance";

export interface RequestWithdrawalRepository {
  requestInTx(input: {
    actorId: string;
    programId: string;
    amount: string;
    purpose: string;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    ip?: string | null;
  }): Promise<
    | { ok: true; withdrawalId: string }
    | { ok: false; statusCode: 403 | 404 | 409; message: string }
  >;
  cancelInTx(input: {
    actorId: string;
    withdrawalId: string;
    ip?: string | null;
  }): Promise<
    | { ok: true }
    | { ok: false; statusCode: 403 | 404 | 409; message: string }
  >;
}

const prismaRepo: RequestWithdrawalRepository = {
  requestInTx: (input) =>
    prisma.$transaction(async (tx) => {
      // Kunci baris program agar dua pengajuan serentak tidak melampaui saldo tersedia.
      await tx.$queryRaw`SELECT id FROM "programs" WHERE id = ${input.programId} FOR UPDATE`;

      const program = await tx.program.findUnique({
        where: { id: input.programId },
        select: {
          id: true,
          status: true,
          organizerId: true,
          category: { select: { type: true } },
          organizer: {
            select: { id: true, userId: true, verificationStatus: true },
          },
        },
      });

      if (!program) {
        return { ok: false as const, statusCode: 404 as const, message: "Program tidak ditemukan." };
      }

      if (
        !program.organizer ||
        program.organizer.userId !== input.actorId ||
        program.organizer.verificationStatus !== VerificationStatus.APPROVED
      ) {
        return {
          ok: false as const,
          statusCode: 403 as const,
          message: "Anda hanya dapat mencairkan dana dari program milik organizer Anda yang terverifikasi.",
        };
      }

      if (
        program.status !== ProgramStatus.ACTIVE &&
        program.status !== ProgramStatus.COMPLETED
      ) {
        return {
          ok: false as const,
          statusCode: 409 as const,
          message: "Pencairan hanya dapat diajukan untuk program berstatus Aktif atau Selesai.",
        };
      }

      const balance = await getProgramAvailableBalance(
        tx,
        program.id,
        program.category.type,
      );
      if (toMoneyCents(input.amount) > toMoneyCents(balance.availableBalance)) {
        return {
          ok: false as const,
          statusCode: 409 as const,
          message: `Nominal pengajuan melebihi saldo pencatatan internal tersedia (Rp ${balance.availableBalance}).`,
        };
      }

      const created = await tx.withdrawal.create({
        data: {
          programId: program.id,
          organizerId: program.organizer.id,
          amount: input.amount,
          purpose: input.purpose,
          bankName: input.bankName,
          accountNumber: input.accountNumber,
          accountHolder: input.accountHolder,
          status: WithdrawalStatus.PENDING,
        },
        select: { id: true },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.WITHDRAWAL_REQUESTED,
        entityType: "Withdrawal",
        entityId: created.id,
        after: {
          programId: program.id,
          amount: input.amount,
          bankName: input.bankName,
          accountNumber: input.accountNumber,
          status: WithdrawalStatus.PENDING,
        },
        ip: input.ip ?? null,
      });

      return { ok: true as const, withdrawalId: created.id };
    }),
  cancelInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const withdrawal = await tx.withdrawal.findUnique({
        where: { id: input.withdrawalId },
        select: {
          id: true,
          status: true,
          organizer: { select: { userId: true } },
        },
      });

      if (!withdrawal) {
        return { ok: false as const, statusCode: 404 as const, message: "Pengajuan pencairan tidak ditemukan." };
      }

      if (withdrawal.organizer.userId !== input.actorId) {
        return { ok: false as const, statusCode: 403 as const, message: "Akses ditolak." };
      }

      if (!canTransitionWithdrawalStatus(withdrawal.status, WithdrawalStatus.CANCELLED)) {
        return {
          ok: false as const,
          statusCode: 409 as const,
          message: "Hanya pencairan berstatus Menunggu yang dapat dibatalkan.",
        };
      }

      const updated = await tx.withdrawal.updateMany({
        where: { id: withdrawal.id, status: WithdrawalStatus.PENDING },
        data: { status: WithdrawalStatus.CANCELLED },
      });

      if (updated.count !== 1) {
        return {
          ok: false as const,
          statusCode: 409 as const,
          message: "Pengajuan pencairan sudah diproses oleh permintaan lain.",
        };
      }

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.WITHDRAWAL_CANCELLED,
        entityType: "Withdrawal",
        entityId: withdrawal.id,
        before: { status: withdrawal.status },
        after: { status: WithdrawalStatus.CANCELLED },
        ip: input.ip ?? null,
      });

      return { ok: true as const };
    }),
};

export async function requestWithdrawal(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: RequestWithdrawalRepository } = {},
): Promise<
  | { ok: true; withdrawalId: string }
  | { ok: false; statusCode: 400 | 401 | 403 | 404 | 409; message: string }
> {
  if (!actor) {
    return { ok: false, statusCode: 401, message: "Autentikasi diperlukan." };
  }
  if (actor.role !== Role.ORGANIZER && actor.role !== Role.ADMIN) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya organizer terverifikasi yang dapat mengajukan pencairan.",
    };
  }

  const parsed = requestWithdrawalSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data pengajuan pencairan tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  return repo.requestInTx({
    actorId: actor.id,
    ...parsed.data,
    ip: options.ip,
  });
}

export async function cancelWithdrawal(
  actor: CurrentUser | null,
  withdrawalId: string,
  options: { ip?: string | null } = {},
  deps: { repo?: RequestWithdrawalRepository } = {},
): Promise<
  | { ok: true }
  | { ok: false; statusCode: 401 | 403 | 404 | 409; message: string }
> {
  if (!actor) {
    return { ok: false, statusCode: 401, message: "Autentikasi diperlukan." };
  }
  const repo = deps.repo ?? prismaRepo;
  return repo.cancelInTx({
    actorId: actor.id,
    withdrawalId,
    ip: options.ip,
  });
}
