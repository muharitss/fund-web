import "server-only";
import {
  AuditActorType,
  FundType,
  WithdrawalStatus,
  ZakatAsnaf,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import {
  formatMoneyCents,
  toMoneyCents,
} from "@/features/withdrawals/services/get-available-balance";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { createDistributionSchema } from "@/lib/validations/distribution";

export interface CreateDistributionRepository {
  createInTx(input: {
    actorId: string;
    programId: string;
    withdrawalId: string | null;
    amount: string;
    distributedAt: Date;
    recipientDescription: string;
    description: string;
    fundType: FundType;
    zakatAsnaf: ZakatAsnaf | null;
    beneficiaryCount: number | null;
    isDemo: boolean;
    ip?: string | null;
  }): Promise<
    | { ok: true; distributionId: string }
    | { ok: false; statusCode: 400 | 404 | 409; message: string }
  >;
}

const prismaRepo: CreateDistributionRepository = {
  createInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "programs" WHERE id = ${input.programId} FOR UPDATE`;

      const program = await tx.program.findUnique({
        where: { id: input.programId },
        select: { id: true },
      });
      if (!program) {
        return { ok: false as const, statusCode: 404 as const, message: "Program tidak ditemukan." };
      }

      if (input.withdrawalId) {
        const wd = await tx.withdrawal.findUnique({
          where: { id: input.withdrawalId },
          select: { id: true, programId: true, status: true },
        });
        if (!wd || wd.programId !== input.programId || wd.status !== WithdrawalStatus.PAID) {
          return {
            ok: false as const,
            statusCode: 400 as const,
            message: "Referensi pencairan harus milik program yang sama dan berstatus PAID.",
          };
        }
      }

      const [paidWithdrawalsAgg, existingDistributionsAgg] = await Promise.all([
        tx.withdrawal.aggregate({
          where: { programId: input.programId, status: WithdrawalStatus.PAID },
          _sum: { amount: true },
        }),
        tx.distribution.aggregate({
          where: { programId: input.programId },
          _sum: { amount: true },
        }),
      ]);

      const totalPaidCents = toMoneyCents(
        paidWithdrawalsAgg._sum.amount?.toString() ?? "0",
      );
      const totalDistributedCents = toMoneyCents(
        existingDistributionsAgg._sum.amount?.toString() ?? "0",
      );
      const requestCents = toMoneyCents(input.amount);

      if (totalDistributedCents + requestCents > totalPaidCents) {
        const remaining = totalPaidCents > totalDistributedCents
          ? formatMoneyCents(totalPaidCents - totalDistributedCents)
          : "0";
        return {
          ok: false as const,
          statusCode: 409 as const,
          message: `Total penyaluran tidak boleh melebihi total pencairan PAID (sisa dapat dicatat: Rp ${remaining}).`,
        };
      }

      const created = await tx.distribution.create({
        data: {
          programId: input.programId,
          withdrawalId: input.withdrawalId,
          amount: input.amount,
          distributedAt: input.distributedAt,
          recipientDescription: input.recipientDescription,
          description: input.description,
          fundType: input.fundType,
          zakatAsnaf: input.fundType === FundType.ZAKAT ? input.zakatAsnaf : null,
          beneficiaryCount: input.beneficiaryCount,
          createdById: input.actorId,
          isDemo: input.isDemo,
        },
        select: { id: true },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.DISTRIBUTION_CREATED,
        entityType: "Distribution",
        entityId: created.id,
        after: {
          programId: input.programId,
          amount: input.amount,
          fundType: input.fundType,
          zakatAsnaf: input.fundType === FundType.ZAKAT ? input.zakatAsnaf : null,
          beneficiaryCount: input.beneficiaryCount,
          distributedAt: input.distributedAt.toISOString(),
          isDemo: input.isDemo,
        },
        ip: input.ip ?? null,
      });

      return { ok: true as const, distributionId: created.id };
    }),
};

export async function createDistribution(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: CreateDistributionRepository } = {},
): Promise<
  | { ok: true; distributionId: string }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string }
> {
  if (!hasAdminPermission(actor, "FINANCE_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang dapat mencatat penyaluran dana.",
    };
  }

  const parsed = createDistributionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data penyaluran tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  return repo.createInTx({
    actorId: actor.id,
    ...parsed.data,
    zakatAsnaf:
      parsed.data.fundType === FundType.ZAKAT ? parsed.data.zakatAsnaf : null,
    ip: options.ip,
  });
}
