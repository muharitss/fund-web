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
  const trimmed = rawAmount.trim();
  const isNegative = trimmed.startsWith("-");
  const cleaned = trimmed.replace(/^[+-]/, "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned) || Number(cleaned) === 0) {
    throw new Error("Nominal entri ledger harus valid dan tidak boleh nol.");
  }

  if (OUTFLOW_TYPES.has(entryType)) {
    return `-${cleaned}`;
  }
  if (entryType === LedgerEntryType.ADJUSTMENT) {
    return isNegative ? `-${cleaned}` : cleaned;
  }
  return cleaned;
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
