import "server-only";
import { FundType, LedgerEntryType } from "@prisma/client";

export interface RecordLedgerEntryInput {
  entryType: LedgerEntryType;
  fundType: FundType;
  /** Nominal positif dalam Rupiah; tanda negatif diterapkan otomatis untuk tipe *_OUT. */
  amount: string;
  programId?: string | null;
  referenceType: string;
  referenceId: string;
  description: string;
}

export interface LedgerWriter {
  financialLedger: {
    create: (args: {
      data: {
        entryType: LedgerEntryType;
        fundType: FundType;
        amount: string;
        programId: string | null;
        referenceType: string;
        referenceId: string;
        description: string;
      };
    }) => Promise<unknown>;
  };
}

const OUTFLOW_TYPES = new Set<LedgerEntryType>([
  LedgerEntryType.REFUND_OUT,
  LedgerEntryType.WITHDRAWAL_OUT,
]);

function normalizeLedgerAmount(
  entryType: LedgerEntryType,
  rawAmount: string,
): string {
  const cleaned = rawAmount.trim().replace(/^[+-]/, "");
  return OUTFLOW_TYPES.has(entryType) ? `-${cleaned}` : cleaned;
}

/** Catat entri ledger immutable (append-only; tidak pernah update/delete). */
export async function recordLedgerEntry(
  client: LedgerWriter,
  input: RecordLedgerEntryInput,
): Promise<void> {
  await client.financialLedger.create({
    data: {
      entryType: input.entryType,
      fundType: input.fundType,
      amount: normalizeLedgerAmount(input.entryType, input.amount),
      programId: input.programId ?? null,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      description: input.description,
    },
  });
}
