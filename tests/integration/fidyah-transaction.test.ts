import { DonationStatus, FidyahKafaratType, FundType, LedgerEntryType } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { createFidyahTransaction } from "@/features/zakat/services/create-fidyah-transaction";
import { verifyFinancialInvariants, type FinanceVerifyClient } from "@/features/ledger/services/verify-invariants";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

const ACTIVE_CONFIG = {
  id: "cfg_1",
  isActive: true,
  effectiveFrom: "2026-12-01T00:00:00.000Z",
  goldPricePerGram: "1500000",
  silverPricePerGram: "15000",
  nisabGoldGrams: "85",
  nisabSilverGrams: "595",
  nisabIncomeMonthly: "7140000",
  nisabMaal: "85680000",
  nisabAgricultureKg: "653",
  agricultureCommodityPricePerKg: "7000",
  rateIncome: "0.025",
  rateMaal: "0.025",
  rateAgricultureRain: "0.10000",
  rateAgricultureIrrigated: "0.05000",
  fitrahAmountPerPerson: "45000",
  fitrahRiceKgPerPerson: "2.5",
  fidyahAmountPerDay: "50000",
  kafaratMealUnitAmount: "25000",
  hijriYear: 1447,
  sourceNote: "SK Lembaga 2026",
  createdById: "admin_1",
  createdAt: "2026-12-01T00:00:00.000Z",
};

describe("createFidyahTransaction & ledger invariant", () => {
  it("computes fidyah amount server-side and supports guest & idempotency", async () => {
    const store: Array<{
      id: string;
      orderId: string;
      idempotencyKey?: string;
      userId: string | null;
      type: FidyahKafaratType;
      amount: string;
    }> = [];

    const repo = {
      getActiveConfig: async () => ACTIVE_CONFIG,
      findByIdempotencyKey: async (key: string) =>
        store.find((item) => item.idempotencyKey === key) ?? null,
      createPending: async (input: {
        orderId: string;
        idempotencyKey?: string;
        userId: string | null;
        type: FidyahKafaratType;
        amount: number;
      }) => {
        const created = {
          id: `fdy_${store.length + 1}`,
          orderId: input.orderId,
          idempotencyKey: input.idempotencyKey,
          userId: input.userId,
          type: input.type,
          amount: String(input.amount),
        };
        store.push(created);
        return created;
      },
    };

    const rateStore = new MemoryRateLimitStore();
    const first = await createFidyahTransaction(
      {
        calculation: { type: "FIDYAH", days: 4 },
        expectedConfigId: "cfg_1",
        payerName: "Hamba Allah",
        payerEmail: "guest@example.com",
      },
      { clientIp: "127.0.0.1", sessionUserId: null, idempotencyKey: "idem-fidyah-0001" },
      { repo, rateLimitStore: rateStore, generateOrderId: () => "FDY-20261216-0123456789" },
    );

    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.calculatedAmount).toBe(200_000);
      expect(first.deduplicated).toBe(false);
      expect(first.orderId).toBe("FDY-20261216-0123456789");
    }

    const replay = await createFidyahTransaction(
      {
        calculation: { type: "FIDYAH", days: 4 },
        expectedConfigId: "cfg_1",
        payerName: "Hamba Allah",
        payerEmail: "guest@example.com",
      },
      { clientIp: "127.0.0.1", sessionUserId: null, idempotencyKey: "idem-fidyah-0001" },
      { repo, rateLimitStore: rateStore },
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(replay.deduplicated).toBe(true);
  });

  it("verifies FundType.FIDYAH_KAFARAT invariants in verifyFinancialInvariants", async () => {
    const paidAt = new Date("2026-12-16T01:00:00Z");
    const mockClient = {
      program: { findMany: async () => [] },
      donation: { findMany: async () => [] },
      zakatTransaction: { findMany: async () => [] },
      fidyahKafaratTransaction: {
        findMany: async () => [
          {
            id: "fdy_1",
            orderId: "FDY-20261216-ABCDEFGHJK",
            amount: "200000.00",
            status: DonationStatus.PAID,
            paidAt,
            isDemo: false,
          },
        ],
      },
      financialLedger: {
        findMany: async () => [
          {
            id: "led_fdy_1",
            entryType: LedgerEntryType.FIDYAH_KAFARAT_IN,
            fundType: FundType.FIDYAH_KAFARAT,
            amount: "200000.00",
            programId: null,
            referenceType: "FidyahKafaratTransaction",
            referenceId: "fdy_1",
          },
        ],
      },
      withdrawal: { findMany: async () => [] },
      distribution: { findMany: async () => [] },
      distributionReport: { findMany: async () => [] },
      fundraiserAttribution: { findMany: async () => [] },
      donationPrayer: { findMany: async () => [] },
      paymentWebhookEvent: { findMany: async () => [] },
    } as unknown as FinanceVerifyClient;

    const okReport = await verifyFinancialInvariants(mockClient);
    expect(okReport.passed).toBe(true);

    // Pecah invarian: programId tidak null pada ledger Fidyah/Kafarat
    const brokenClient = {
      ...mockClient,
      financialLedger: {
        findMany: async () => [
          {
            id: "led_fdy_1",
            entryType: LedgerEntryType.FIDYAH_KAFARAT_IN,
            fundType: FundType.FIDYAH_KAFARAT,
            amount: "200000.00",
            programId: "prog_wrong",
            referenceType: "FidyahKafaratTransaction",
            referenceId: "fdy_1",
          },
        ],
      },
    } as unknown as FinanceVerifyClient;
    const brokenReport = await verifyFinancialInvariants(brokenClient);
    expect(brokenReport.passed).toBe(false);
    expect(brokenReport.checks.find((c) => c.id === 11)?.passed).toBe(false);
  });
});
