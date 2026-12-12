import "server-only";
import { DonationStatus, FundType, LedgerEntryType, Prisma } from "@prisma/client";

export async function recalculateProgramCollectedAmount(
  tx: Prisma.TransactionClient,
  programId: string,
): Promise<{ collectedAmount: string; donorCount: number }> {
  const [ledgerAgg, donorCount] = await Promise.all([
    tx.financialLedger.aggregate({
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
    tx.donation.count({
      where: { programId, status: DonationStatus.PAID },
    }),
  ]);

  const rawSum = ledgerAgg._sum.amount?.toString() ?? "0";
  const collectedAmount = Number(rawSum) < 0 ? "0" : rawSum;

  await tx.program.update({
    where: { id: programId },
    data: {
      collectedAmount,
      donorCount,
    },
  });

  return { collectedAmount, donorCount };
}
