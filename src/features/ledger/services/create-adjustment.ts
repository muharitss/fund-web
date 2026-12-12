import "server-only";
import {
  AuditActorType,
  FundType,
  LedgerEntryType,
  Role,
} from "@prisma/client";
import { z } from "zod";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { recordLedgerEntry } from "@/features/ledger/services/record-ledger-entry";
import { recalculateProgramCollectedAmount } from "@/features/ledger/services/recalculate-program-total";
import type { CurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export const ledgerAdjustmentSchema = z.object({
  entryType: z.enum([LedgerEntryType.ADJUSTMENT, LedgerEntryType.REFUND_OUT]),
  fundType: z.enum([FundType.DONATION, FundType.ZAKAT]),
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

function toCents(raw: string): bigint {
  const trimmed = raw.trim();
  const negative = trimmed.startsWith("-");
  const unsigned = trimmed.replace(/^[+-]/, "");
  const [intPart = "0", decPart = ""] = unsigned.split(".");
  const normalizedDec = decPart.padEnd(2, "0").slice(0, 2);
  const value = BigInt(`${intPart}${normalizedDec}`);
  return negative ? -value : value;
}

export interface AdjustmentRepository {
  findReference(
    referenceType: "DONATION" | "ZAKAT",
    referenceId: string,
  ): Promise<{ id: string; orderId: string; programId: string | null } | null>;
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

function formatCents(cents: bigint): string {
  const neg = cents < 0n;
  const abs = neg ? -cents : cents;
  const i = abs / 100n;
  const d = abs % 100n;
  const str = d === 0n ? i.toString() : `${i}.${d.toString().padStart(2, "0")}`;
  return neg ? `-${str}` : str;
}

const prismaRepo: AdjustmentRepository = {
  async findReference(referenceType, referenceId) {
    if (referenceType === "DONATION") {
      const d = await prisma.donation.findUnique({
        where: { id: referenceId },
        select: { id: true, orderId: true, programId: true },
      });
      return d ? { id: d.id, orderId: d.orderId, programId: d.programId } : null;
    }
    const ztx = await prisma.zakatTransaction.findUnique({
      where: { id: referenceId },
      select: { id: true, orderId: true },
    });
    return ztx ? { id: ztx.id, orderId: ztx.orderId, programId: null } : null;
  },
  executeAdjustmentInTx: (input) =>
    prisma.$transaction(async (tx) => {
      if (input.programId) {
        await tx.$queryRaw`SELECT id FROM "programs" WHERE id = ${input.programId} FOR UPDATE`;
      }

      const currentAgg = await tx.financialLedger.aggregate({
        where: input.programId
          ? { fundType: input.fundType, programId: input.programId }
          : { fundType: input.fundType },
        _sum: { amount: true },
      });

      const currentCents = toCents(currentAgg._sum.amount?.toString() ?? "0");
      const deltaCents = toCents(input.signedAmount);
      const nextCents = currentCents + deltaCents;

      if (nextCents < 0n && !input.confirmNegativeBalance) {
        return {
          ok: false as const,
          statusCode: 409 as const,
          message:
            "Adjustment ini akan membuat saldo tercatat menjadi negatif. Centang konfirmasi saldo negatif jika memang disengaja.",
        };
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
      if (input.fundType === FundType.DONATION && input.programId) {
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
        before: { balance: formatCents(currentCents) },
        after: {
          entryType: input.entryType,
          fundType: input.fundType,
          amount: input.signedAmount,
          resultingBalance: formatCents(nextCents),
          reason: input.reason,
          confirmNegativeBalance: input.confirmNegativeBalance,
        },
        ip: input.ip ?? null,
      });

      return {
        ok: true as const,
        resultingBalance: formatCents(nextCents),
        collectedAmount,
      };
    }),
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
  if (!actor || actor.role !== Role.ADMIN) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang dapat membuat entri adjustment atau pencatatan refund.",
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
  if (
    (data.referenceType === "DONATION" && data.fundType !== FundType.DONATION) ||
    (data.referenceType === "ZAKAT" && data.fundType !== FundType.ZAKAT)
  ) {
    return {
      ok: false,
      statusCode: 400,
      message: "Tipe dana harus sesuai dengan jenis transaksi referensi.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const reference = await repo.findReference(data.referenceType, data.referenceId);
  if (!reference) {
    return { ok: false, statusCode: 404, message: "Transaksi referensi tidak ditemukan." };
  }

  const cleanedUnsigned = data.amount.replace(/^[+-]/, "");
  const signedAmount =
    data.entryType === LedgerEntryType.REFUND_OUT
      ? `-${cleanedUnsigned}`
      : data.amount.startsWith("-")
        ? `-${cleanedUnsigned}`
        : cleanedUnsigned;

  return repo.executeAdjustmentInTx({
    entryType: data.entryType,
    fundType: data.fundType,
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
