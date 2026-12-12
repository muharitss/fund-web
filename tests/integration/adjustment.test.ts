import { FundType, LedgerEntryType, Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createLedgerAdjustment,
  type AdjustmentRepository,
} from "@/features/ledger/services/create-adjustment";

const ADMIN = { id: "admin-1", role: Role.ADMIN, name: "Admin", email: "a@test.com" };
const USER = { id: "user-1", role: Role.USER, name: "User", email: "u@test.com" };

describe("Ledger adjustment & refund recording", () => {
  it("rejects non-admin and mismatched fund/reference types", async () => {
    const repo: AdjustmentRepository = {
      findReference: vi.fn(),
      executeAdjustmentInTx: vi.fn(),
    };

    const nonAdmin = await createLedgerAdjustment(
      USER,
      {
        entryType: LedgerEntryType.ADJUSTMENT,
        fundType: FundType.DONATION,
        amount: "-50000",
        referenceType: "DONATION",
        referenceId: "don-1",
        reason: "Koreksi nominal karena salah input.",
      },
      {},
      { repo },
    );
    expect(nonAdmin).toMatchObject({ ok: false, statusCode: 403 });

    const mismatch = await createLedgerAdjustment(
      ADMIN,
      {
        entryType: LedgerEntryType.ADJUSTMENT,
        fundType: FundType.ZAKAT,
        amount: "-50000",
        referenceType: "DONATION",
        referenceId: "don-1",
        reason: "Koreksi nominal karena salah input.",
      },
      {},
      { repo },
    );
    expect(mismatch).toMatchObject({ ok: false, statusCode: 400 });
  });

  it("forces negative sign on REFUND_OUT and passes confirmNegativeBalance to tx", async () => {
    const executeAdjustmentInTx = vi.fn().mockResolvedValue({
      ok: true,
      resultingBalance: "50000",
      collectedAmount: "50000",
    });
    const repo: AdjustmentRepository = {
      findReference: async () => ({
        id: "don-1",
        orderId: "DON-1",
        programId: "prog-1",
      }),
      executeAdjustmentInTx,
    };

    const res = await createLedgerAdjustment(
      ADMIN,
      {
        entryType: LedgerEntryType.REFUND_OUT,
        fundType: FundType.DONATION,
        amount: "50000",
        referenceType: "DONATION",
        referenceId: "don-1",
        reason: "Refund diproses di Midtrans #RF12345.",
        confirmNegativeBalance: false,
      },
      {},
      { repo },
    );

    expect(res).toEqual({
      ok: true,
      resultingBalance: "50000",
      collectedAmount: "50000",
    });
    expect(executeAdjustmentInTx).toHaveBeenCalledWith(
      expect.objectContaining({
        entryType: LedgerEntryType.REFUND_OUT,
        signedAmount: "-50000",
        programId: "prog-1",
      }),
    );
  });
});
