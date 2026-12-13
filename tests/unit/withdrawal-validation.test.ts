import { describe, expect, it } from "vitest";
import {
  formatMoneyCents,
  getProgramAvailableBalance,
  toMoneyCents,
} from "@/features/withdrawals/services/get-available-balance";
import {
  markWithdrawalPaidSchema,
  rejectWithdrawalSchema,
  requestWithdrawalSchema,
} from "@/lib/validations/withdrawal";

describe("validasi pencairan dan perhitungan saldo tersedia", () => {
  it("memvalidasi input pengajuan, penolakan, dan pelunasan pencairan", () => {
    const reqOk = requestWithdrawalSchema.safeParse({
      programId: "prog_1",
      amount: "500000",
      purpose: "Penyaluran bantuan bahan pokok tahap pertama.",
      bankName: "Bank Demo Syariah",
      accountNumber: "0000-1234-5678",
      accountHolder: "Lembaga Demo",
    });
    expect(reqOk.success).toBe(true);
    if (reqOk.success) {
      expect(reqOk.data.accountNumber).toBe("000012345678");
    }

    expect(
      requestWithdrawalSchema.safeParse({
        programId: "prog_1",
        amount: "5000",
        purpose: "Penyaluran bantuan bahan pokok tahap pertama.",
        bankName: "Bank",
        accountNumber: "123456",
        accountHolder: "Lembaga",
      }).success,
    ).toBe(false);

    expect(
      rejectWithdrawalSchema.safeParse({ withdrawalId: "wd_1", reason: "pendek" })
        .success,
    ).toBe(false);

    expect(
      markWithdrawalPaidSchema.safeParse({
        withdrawalId: "wd_1",
        transferReference: "TRF-001",
        paidAt: "2026-12-10T00:00:00Z",
      }).success,
    ).toBe(true);
  });

  it("mengonversi dan memformat uang dalam sen tanpa galat float serta menjaga saldo >= 0", async () => {
    expect(toMoneyCents("125000.50")).toBe(12500050n);
    expect(toMoneyCents("-50000.00")).toBe(-5000000n);
    expect(formatMoneyCents(12500050n)).toBe("125000.50");
    expect(formatMoneyCents(5000000n)).toBe("50000");

    const clamped = await getProgramAvailableBalance(
      {
        financialLedger: {
          aggregate: async () => ({ _sum: { amount: "100000.00" } }),
        },
        withdrawal: {
          aggregate: async () => ({ _sum: { amount: "150000.00" } }),
        },
      },
      "prog_1",
    );
    expect(clamped.availableBalance).toBe("0");
  });
});
