import {
  DonationStatus,
  FundType,
  LedgerEntryType,
  ProgramCategoryType,
  Role,
} from "@prisma/client";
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
      findReference: async () => ({
        id: "don-1",
        orderId: "DON-1",
        programId: "prog-1",
        programCategoryType: ProgramCategoryType.SEDEKAH,
        status: DonationStatus.PAID,
      }),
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

  it("derives ZAKAT fundType for ZAKAT-category programs and rejects REFUND_OUT on non-PAID transactions", async () => {
    const executeAdjustmentInTx = vi.fn().mockResolvedValue({
      ok: true,
      resultingBalance: "100000",
      collectedAmount: "100000",
    });

    const zakatProgramRepo: AdjustmentRepository = {
      findReference: async () => ({
        id: "don-zakat",
        orderId: "DON-Z1",
        programId: "prog-zakat",
        programCategoryType: ProgramCategoryType.ZAKAT,
        status: DonationStatus.PENDING,
      }),
      executeAdjustmentInTx,
    };

    const wrongFundForZakatProg = await createLedgerAdjustment(
      ADMIN,
      {
        entryType: LedgerEntryType.ADJUSTMENT,
        fundType: FundType.DONATION,
        amount: "25000",
        referenceType: "DONATION",
        referenceId: "don-zakat",
        reason: "Koreksi donasi program zakat.",
      },
      {},
      { repo: zakatProgramRepo },
    );
    expect(wrongFundForZakatProg).toMatchObject({ ok: false, statusCode: 400 });

    const unpaidRefund = await createLedgerAdjustment(
      ADMIN,
      {
        entryType: LedgerEntryType.REFUND_OUT,
        amount: "25000",
        referenceType: "DONATION",
        referenceId: "don-zakat",
        reason: "Percobaan refund pada transaksi pending.",
      },
      {},
      { repo: zakatProgramRepo },
    );
    expect(unpaidRefund).toMatchObject({ ok: false, statusCode: 409 });

    const autoDerived = await createLedgerAdjustment(
      ADMIN,
      {
        entryType: LedgerEntryType.ADJUSTMENT,
        amount: "25000",
        referenceType: "DONATION",
        referenceId: "don-zakat",
        reason: "Koreksi nominal program zakat yang sah.",
      },
      {},
      { repo: zakatProgramRepo },
    );
    expect(autoDerived.ok).toBe(true);
    expect(executeAdjustmentInTx).toHaveBeenCalledWith(
      expect.objectContaining({
        fundType: FundType.ZAKAT,
        programId: "prog-zakat",
      }),
    );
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
        programCategoryType: ProgramCategoryType.SEDEKAH,
        status: DonationStatus.PAID,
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

  it("rejects REFUND_OUT when amount differs from zakat transaction amount", async () => {
    const executeAdjustmentInTx = vi.fn();
    const repo: AdjustmentRepository = {
      findReference: async () => ({
        id: "zkt-1",
        orderId: "ZKT-1",
        programId: null,
        programCategoryType: null,
        status: DonationStatus.PAID,
        amount: "250000.00",
      }),
      executeAdjustmentInTx,
    };

    const res = await createLedgerAdjustment(
      ADMIN,
      {
        entryType: LedgerEntryType.REFUND_OUT,
        fundType: FundType.ZAKAT,
        amount: "50000",
        referenceType: "ZAKAT",
        referenceId: "zkt-1",
        reason: "Nominal salah saat input refund.",
      },
      {},
      { repo },
    );

    expect(res).toMatchObject({ ok: false, statusCode: 400 });
    expect(executeAdjustmentInTx).not.toHaveBeenCalled();
  });
});
