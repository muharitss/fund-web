import "server-only";
import {
  FundType,
  LedgerEntryType,
  Prisma,
  WithdrawalStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { formatMoneyCents, toMoneyCents } from "@/lib/utils/money";

export { formatMoneyCents, toMoneyCents };

export interface BalanceQueryClient {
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
 * Hitung saldo pencatatan internal tersedia per program dari ledger donasi
 * dikurangi total pencairan PENDING/APPROVED/PAID. Dana zakat tidak pernah dihitung.
 */
export async function getProgramAvailableBalance(
  client: BalanceQueryClient,
  programId: string,
): Promise<ProgramAvailableBalance> {
  const [ledgerAgg, withdrawalAgg] = await Promise.all([
    client.financialLedger.aggregate({
      where: {
        programId,
        fundType: FundType.DONATION,
        entryType: {
          in: [
            LedgerEntryType.DONATION_IN,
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
