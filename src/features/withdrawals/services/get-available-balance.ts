import "server-only";
import {
  FundType,
  LedgerEntryType,
  Prisma,
  ProgramCategoryType,
  WithdrawalStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { formatMoneyCents, toMoneyCents } from "@/lib/utils/money";

export { formatMoneyCents, toMoneyCents };

export interface BalanceQueryClient {
  program?: {
    findUnique: (args: {
      where: { id: string };
      select: { category: { select: { type: true } } };
    }) => Promise<{ category: { type: ProgramCategoryType } } | null>;
  };
  financialLedger: {
    aggregate: (args: {
      where: Prisma.FinancialLedgerWhereInput;
      _sum: { amount: true };
    }) => Promise<{ _sum: { amount: { toString(): string } | null } }>;
  };
  withdrawal: {
    aggregate: (args: {
      where: Prisma.WithdrawalWhereInput;
      _sum: { amount: true };
    }) => Promise<{ _sum: { amount: { toString(): string } | null } }>;
  };
}

export interface ProgramAvailableBalance {
  netDonationLedger: string;
  reservedWithdrawals: string;
  availableBalance: string;
}

/**
 * Hitung saldo pencatatan internal tersedia per program dari ledger masuk bersih
 * dikurangi total pencairan PENDING/APPROVED/PAID.
 * Program berkategori ZAKAT membaca fundType ZAKAT (ZAKAT_IN), program lain membaca DONATION (DONATION_IN).
 */
export async function getProgramAvailableBalance(
  client: BalanceQueryClient,
  programId: string,
  categoryType?: ProgramCategoryType,
): Promise<ProgramAvailableBalance> {
  let resolvedCategory = categoryType;
  if (!resolvedCategory && client.program?.findUnique) {
    const program = await client.program.findUnique({
      where: { id: programId },
      select: { category: { select: { type: true } } },
    });
    resolvedCategory = program?.category.type;
  }

  const isZakatProgram = resolvedCategory === ProgramCategoryType.ZAKAT;
  const fundType = isZakatProgram ? FundType.ZAKAT : FundType.DONATION;
  const inflowType = isZakatProgram
    ? LedgerEntryType.ZAKAT_IN
    : LedgerEntryType.DONATION_IN;

  const [ledgerAgg, withdrawalAgg] = await Promise.all([
    client.financialLedger.aggregate({
      where: {
        programId,
        fundType,
        entryType: {
          in: [
            inflowType,
            LedgerEntryType.REFUND_OUT,
            LedgerEntryType.ADJUSTMENT,
          ],
        },
      },
      _sum: { amount: true },
    }),
    client.withdrawal.aggregate({
      where: {
        programId,
        status: {
          in: [
            WithdrawalStatus.PENDING,
            WithdrawalStatus.APPROVED,
            WithdrawalStatus.PAID,
          ],
        },
      },
      _sum: { amount: true },
    }),
  ]);

  const netCents = toMoneyCents(ledgerAgg._sum.amount?.toString() ?? "0");
  const reservedCents = toMoneyCents(
    withdrawalAgg._sum.amount?.toString() ?? "0",
  );
  const availableCents = netCents > reservedCents ? netCents - reservedCents : 0n;

  return {
    netDonationLedger: formatMoneyCents(netCents),
    reservedWithdrawals: formatMoneyCents(reservedCents),
    availableBalance: formatMoneyCents(availableCents),
  };
}

export async function getProgramAvailableBalanceById(programId: string) {
  return getProgramAvailableBalance(prisma, programId);
}
