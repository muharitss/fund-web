import "server-only";
import {
  DonationStatus,
  FundType,
  LedgerEntryType,
  Prisma,
  ProgramCategoryType,
} from "@prisma/client";

export async function recalculateProgramCollectedAmount(
  tx: Prisma.TransactionClient,
  programId: string,
): Promise<{ collectedAmount: string; donorCount: number }> {
  const program = await tx.program.findUnique({
    where: { id: programId },
    select: { category: { select: { type: true } } },
  });
  const isZakatProgram = program?.category.type === ProgramCategoryType.ZAKAT;
  const fundType = isZakatProgram ? FundType.ZAKAT : FundType.DONATION;
  const inflowType = isZakatProgram
    ? LedgerEntryType.ZAKAT_IN
    : LedgerEntryType.DONATION_IN;

  const [ledgerAgg, donorCount] = await Promise.all([
    tx.financialLedger.aggregate({
      where: {
        programId,
        fundType,
        entryType: {
          in: [inflowType, LedgerEntryType.REFUND_OUT, LedgerEntryType.ADJUSTMENT],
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
