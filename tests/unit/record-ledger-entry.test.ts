import { FundType, LedgerEntryType } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { recordLedgerEntry } from "@/features/ledger/services/record-ledger-entry";

describe("pencatatan entri ledger", () => {
  it("memaksa tanda negatif untuk tipe *_OUT dan mempertahankan tanda ADJUSTMENT", async () => {
    const create = vi.fn(async () => ({}));
    const writer = { financialLedger: { create } };

    await recordLedgerEntry(writer, {
      entryType: LedgerEntryType.DONATION_IN,
      fundType: FundType.DONATION,
      amount: "100000.00",
      programId: "prog_1",
      referenceType: "Donation",
      referenceId: "don_1",
      description: "Donasi masuk",
    });

    await recordLedgerEntry(writer, {
      entryType: LedgerEntryType.WITHDRAWAL_OUT,
      fundType: FundType.DONATION,
      amount: "50000.00",
      programId: "prog_1",
      referenceType: "Withdrawal",
      referenceId: "wd_1",
      description: "Pencairan keluar",
    });

    await recordLedgerEntry(writer, {
      entryType: LedgerEntryType.ADJUSTMENT,
      fundType: FundType.DONATION,
      amount: "-25000",
      programId: "prog_1",
      referenceType: "Donation",
      referenceId: "don_1",
      description: "Koreksi",
    });

    expect(create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ data: expect.objectContaining({ amount: "100000.00" }) }),
    );
    expect(create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ data: expect.objectContaining({ amount: "-50000.00" }) }),
    );
    expect(create).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({ data: expect.objectContaining({ amount: "-25000" }) }),
    );

    await expect(
      recordLedgerEntry(writer, {
        entryType: LedgerEntryType.DONATION_IN,
        fundType: FundType.DONATION,
        amount: "0",
        referenceType: "Donation",
        referenceId: "don_0",
        description: "Nol tidak sah",
      }),
    ).rejects.toThrow(/tidak boleh nol/);
  });
});
