import "server-only";
import {
  FundType,
  LedgerEntryType,
  Prisma,
  WithdrawalStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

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

export function toMoneyCents(raw: string): bigint {
  const trimmed = raw.trim();
  if (!trimmed) return 0n;
  const negative = trimmed.startsWith("-");
  const unsigned = trimmed.replace(/^[+-]/, "");
  const [intPart = "0", decPart = ""] = unsigned.split(".");
  const normalizedDec = decPart.padEnd(2, "0").slice(0, 2);
  const value = BigInt(`${intPart.replace(/\D/g, "") || "0"}${normalizedDec}`);
  return negative ? -value : value;
}

export function formatMoneyCents(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const intPart = abs / 100n;
  const decPart = abs % 100n;
  const str =
    decPart === 0n
      ? intPart.toString()
      : `${intPart}.${decPart.toString().padStart(2, "0")}`;
  return negative ? `-${str}` : str;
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
