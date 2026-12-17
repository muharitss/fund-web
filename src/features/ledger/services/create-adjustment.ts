import "server-only";
import {
  AuditActorType,
  DonationStatus,
  FundType,
  LedgerEntryType,
  PrayerStatus,
  ProgramCategoryType,
} from "@prisma/client";
import { z } from "zod";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { recordLedgerEntry } from "@/features/ledger/services/record-ledger-entry";
import { recalculateProgramCollectedAmount } from "@/features/ledger/services/recalculate-program-total";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { formatMoneyCents, toMoneyCents } from "@/lib/utils/money";

export const ledgerAdjustmentSchema = z.object({
  entryType: z.enum([LedgerEntryType.ADJUSTMENT, LedgerEntryType.REFUND_OUT]),
  fundType: z.enum([FundType.DONATION, FundType.ZAKAT]).optional(),
  amount: z
    .string()
    .trim()
    .regex(/^[+-]?\d+(?:\.\d{1,2})?$/, "Nominal harus berupa angka valid (maks 2 desimal).")
    .refine((val) => Number(val) !== 0, "Nominal tidak boleh nol."),
  referenceType: z.enum(["DONATION", "ZAKAT"]),
  referenceId: z.string().trim().min(1, "ID transaksi referensi wajib diisi."),
  reason: z
    .string()
    .trim()
    .min(10, "Alasan koreksi minimal 10 karakter.")
    .max(500, "Alasan koreksi maksimal 500 karakter."),
  confirmNegativeBalance: z.boolean().default(false),
});

export type LedgerAdjustmentInput = z.infer<typeof ledgerAdjustmentSchema>;

export interface AdjustmentReferenceRecord {
  id: string;
  orderId: string;
  programId: string | null;
  programCategoryType?: ProgramCategoryType | null;
  status?: DonationStatus;
  amount?: string;
}

class AdjustmentRollbackError extends Error {
  constructor(
    public readonly statusCode: 409,
    message: string,
  ) {
    super(message);
  }
}

export interface AdjustmentRepository {
  findReference(
    referenceType: "DONATION" | "ZAKAT",
    referenceId: string,
  ): Promise<AdjustmentReferenceRecord | null>;
  executeAdjustmentInTx(input: {
    entryType: "ADJUSTMENT" | "REFUND_OUT";
    fundType: FundType;
    signedAmount: string;
    programId: string | null;
    referenceType: "DONATION" | "ZAKAT";
    referenceId: string;
    orderId: string;
    reason: string;
    confirmNegativeBalance: boolean;
    actorId: string;
    ip?: string | null;
  }): Promise<
    | { ok: true; resultingBalance: string; collectedAmount?: string }
    | { ok: false; statusCode: 409; message: string }
  >;
}

const prismaRepo: AdjustmentRepository = {
  async findReference(referenceType, referenceId) {
    if (referenceType === "DONATION") {
      const d = await prisma.donation.findUnique({
        where: { id: referenceId },
        select: {
          id: true,
          orderId: true,
          programId: true,
          status: true,
          amount: true,
          program: { select: { category: { select: { type: true } } } },
        },
      });
      return d
        ? {
            id: d.id,
            orderId: d.orderId,
            programId: d.programId,
            programCategoryType: d.program.category.type,
            status: d.status,
            amount: d.amount.toString(),
          }
        : null;
    }
    const ztx = await prisma.zakatTransaction.findUnique({
      where: { id: referenceId },
      select: { id: true, orderId: true, status: true, amount: true },
    });
    return ztx
      ? {
          id: ztx.id,
          orderId: ztx.orderId,
          programId: null,
          programCategoryType: null,
          status: ztx.status,
          amount: ztx.amount.toString(),
        }
      : null;
  },
  executeAdjustmentInTx: async (input) => {
    try {
      return await prisma.$transaction(async (tx) => {
        if (input.programId) {
          await tx.$queryRaw`SELECT id FROM "programs" WHERE id = ${input.programId} FOR UPDATE`;
        } else {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(742001)`;
        }

        const currentAgg = await tx.financialLedger.aggregate({
          where: input.programId
            ? { fundType: input.fundType, programId: input.programId }
            : { fundType: input.fundType, programId: null },
          _sum: { amount: true },
        });

        const currentCents = toMoneyCents(currentAgg._sum.amount?.toString() ?? "0");
        const deltaCents = toMoneyCents(input.signedAmount);
        const nextCents = currentCents + deltaCents;

        if (nextCents < 0n && !input.confirmNegativeBalance) {
          throw new AdjustmentRollbackError(
            409,
            "Adjustment ini akan membuat saldo tercatat menjadi negatif. Centang konfirmasi saldo negatif jika memang disengaja.",
          );
        }

        if (input.entryType === LedgerEntryType.REFUND_OUT) {
          const updated =
            input.referenceType === "DONATION"
              ? await tx.donation.updateMany({
                  where: { id: input.referenceId, status: DonationStatus.PAID },
                  data: { status: DonationStatus.REFUNDED },
                })
              : await tx.zakatTransaction.updateMany({
                  where: { id: input.referenceId, status: DonationStatus.PAID },
                  data: { status: DonationStatus.REFUNDED },
                });

          if (updated.count !== 1) {
            throw new AdjustmentRollbackError(
              409,
              "Pencatatan refund hanya dapat dilakukan untuk transaksi berstatus PAID.",
            );
          }

          await tx.paymentTransaction.updateMany({
            where: { orderId: input.orderId },
            data: { status: DonationStatus.REFUNDED },
          });

          if (input.referenceType === "DONATION") {
            await tx.fundraiserAttribution.deleteMany({
              where: { donationId: input.referenceId },
            });
            await tx.donationPrayer.updateMany({
              where: {
                donationId: input.referenceId,
                status: PrayerStatus.APPROVED,
              },
              data: {
                status: PrayerStatus.REJECTED,
                rejectionReason: "Donasi dikembalikan (refund).",
              },
            });
          }
        }

        await recordLedgerEntry(tx, {
          entryType: input.entryType,
          fundType: input.fundType,
          amount: input.signedAmount,
          programId: input.programId,
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          description: `${input.entryType === LedgerEntryType.REFUND_OUT ? "Pencatatan Refund" : "Koreksi Saldo"} (${input.orderId}): ${input.reason}`,
        });

        let collectedAmount: string | undefined;
        if (input.programId) {
          const recalc = await recalculateProgramCollectedAmount(tx, input.programId);
          collectedAmount = recalc.collectedAmount;
        }

        await writeAuditLog(tx, {
          actorId: input.actorId,
          actorType: AuditActorType.ADMIN,
          action:
            input.entryType === LedgerEntryType.REFUND_OUT
              ? AUDIT_ACTIONS.LEDGER_REFUND_RECORDED
              : AUDIT_ACTIONS.LEDGER_ADJUSTMENT_CREATED,
          entityType: input.referenceType === "DONATION" ? "Donation" : "ZakatTransaction",
          entityId: input.referenceId,
          before: { balance: formatMoneyCents(currentCents) },
          after: {
            entryType: input.entryType,
            fundType: input.fundType,
            amount: input.signedAmount,
            resultingBalance: formatMoneyCents(nextCents),
            reason: input.reason,
            confirmNegativeBalance: input.confirmNegativeBalance,
          },
          ip: input.ip ?? null,
        });

        return {
          ok: true as const,
          resultingBalance: formatMoneyCents(nextCents),
          collectedAmount,
        };
      });
    } catch (error) {
      if (error instanceof AdjustmentRollbackError) {
        return {
          ok: false as const,
          statusCode: error.statusCode,
          message: error.message,
        };
      }
      throw error;
    }
  },
};

export type CreateAdjustmentResult =
  | { ok: true; resultingBalance: string; collectedAmount?: string }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string };

export async function createLedgerAdjustment(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: AdjustmentRepository } = {},
): Promise<CreateAdjustmentResult> {
  if (!hasAdminPermission(actor, "FINANCE_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin keuangan yang dapat membuat entri adjustment atau pencatatan refund.",
    };
  }

  const parsed = ledgerAdjustmentSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data adjustment tidak valid.",
    };
  }

  const data = parsed.data;
  const repo = deps.repo ?? prismaRepo;
  const reference = await repo.findReference(data.referenceType, data.referenceId);
  if (!reference) {
    return { ok: false, statusCode: 404, message: "Transaksi referensi tidak ditemukan." };
  }

  const expectedFundType =
    data.referenceType === "ZAKAT"
      ? FundType.ZAKAT
      : reference.programCategoryType === ProgramCategoryType.ZAKAT
        ? FundType.ZAKAT
        : FundType.DONATION;

  if (data.fundType && data.fundType !== expectedFundType) {
    return {
      ok: false,
      statusCode: 400,
      message: "Tipe dana harus sesuai dengan jenis transaksi dan kategori program referensi.",
    };
  }

  if (
    data.entryType === LedgerEntryType.REFUND_OUT &&
    reference.status !== undefined &&
    reference.status !== DonationStatus.PAID
  ) {
    return {
      ok: false,
      statusCode: 409,
      message: "Pencatatan refund hanya dapat dilakukan untuk transaksi berstatus PAID.",
    };
  }

  const cleanedUnsigned = data.amount.replace(/^[+-]/, "");
  if (
    data.entryType === LedgerEntryType.REFUND_OUT &&
    reference.amount !== undefined &&
    toMoneyCents(cleanedUnsigned) !== toMoneyCents(reference.amount)
  ) {
    return {
      ok: false,
      statusCode: 400,
      message: `Nominal refund harus sama persis dengan nominal transaksi (Rp ${reference.amount}).`,
    };
  }

  const signedAmount =
    data.entryType === LedgerEntryType.REFUND_OUT
      ? `-${cleanedUnsigned}`
      : data.amount.startsWith("-")
        ? `-${cleanedUnsigned}`
        : cleanedUnsigned;

  return repo.executeAdjustmentInTx({
    entryType: data.entryType,
    fundType: expectedFundType,
    signedAmount,
    programId: reference.programId,
    referenceType: data.referenceType,
    referenceId: reference.id,
    orderId: reference.orderId,
    reason: data.reason,
    confirmNegativeBalance: data.confirmNegativeBalance,
    actorId: actor.id,
    ip: options.ip,
  });
}
