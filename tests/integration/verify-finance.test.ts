import {
  DonationStatus,
  FundType,
  LedgerEntryType,
  PrayerStatus,
  ProgramCategoryType,
  WebhookEventResult,
  WithdrawalStatus,
} from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  verifyFinancialInvariants,
  type FinanceVerifyClient,
} from "@/features/ledger/services/verify-invariants";

function makeCleanState(): {
  programs: Array<{
    id: string;
    slug: string;
    collectedAmount: string;
    donorCount: number;
    category: { type: ProgramCategoryType };
  }>;
  donations: Array<{
    id: string;
    orderId: string;
    programId: string;
    userId: string | null;
    amount: string;
    status: DonationStatus;
    paidAt: Date | null;
    isDemo: boolean;
    fundraiserReferralId: string | null;
  }>;
  zakatTxs: Array<{
    id: string;
    orderId: string;
    amount: string;
    status: DonationStatus;
    paidAt: Date | null;
    isDemo: boolean;
  }>;
  ledgers: Array<{
    id: string;
    entryType: LedgerEntryType;
    fundType: FundType;
    amount: string;
    programId: string | null;
    referenceType: string;
    referenceId: string;
  }>;
  withdrawals: Array<{
    id: string;
    programId: string;
    amount: string;
    status: WithdrawalStatus;
  }>;
  distributions: Array<{
    id: string;
    programId: string;
    amount: string;
  }>;
  reports: Array<{
    id: string;
    totalDistributed: string;
    items: Array<{ distributionId: string }>;
  }>;
  attributions: Array<{
    id: string;
    donationId: string;
    referralId: string;
    referral: { programId: string; fundraiser: { userId: string } };
  }>;
  prayers: Array<{
    id: string;
    status: PrayerStatus;
    donationId: string | null;
  }>;
  webhooks: Array<{
    id: string;
    dedupeKey: string | null;
    result: WebhookEventResult;
  }>;
} {
  const paidAt = new Date("2026-12-01T09:00:00Z");
  return {
    programs: [
      {
        id: "prog_1",
        slug: "demo-program-1",
        collectedAmount: "500000.00",
        donorCount: 1,
        category: { type: ProgramCategoryType.SEDEKAH },
      },
    ],
    donations: [
      {
        id: "don_1",
        orderId: "DEMO-20260101-DON001",
        programId: "prog_1",
        userId: "user_1",
        amount: "500000.00",
        status: DonationStatus.PAID,
        paidAt,
        isDemo: true,
        fundraiserReferralId: "ref_1",
      },
      {
        id: "don_2",
        orderId: "DEMO-20260101-DON002",
        programId: "prog_1",
        userId: null,
        amount: "100000.00",
        status: DonationStatus.PENDING,
        paidAt: null,
        isDemo: true,
        fundraiserReferralId: null,
      },
    ],
    zakatTxs: [
      {
        id: "zkt_1",
        orderId: "DEMOZKT-20260101-ZKT001",
        amount: "250000.00",
        status: DonationStatus.PAID,
        paidAt,
        isDemo: true,
      },
    ],
    ledgers: [
      {
        id: "led_1",
        entryType: LedgerEntryType.DONATION_IN,
        fundType: FundType.DONATION,
        amount: "500000.00",
        programId: "prog_1",
        referenceType: "Donation",
        referenceId: "don_1",
      },
      {
        id: "led_2",
        entryType: LedgerEntryType.ZAKAT_IN,
        fundType: FundType.ZAKAT,
        amount: "250000.00",
        programId: null,
        referenceType: "ZakatTransaction",
        referenceId: "zkt_1",
      },
      {
        id: "led_3",
        entryType: LedgerEntryType.WITHDRAWAL_OUT,
        fundType: FundType.DONATION,
        amount: "-300000.00",
        programId: "prog_1",
        referenceType: "Withdrawal",
        referenceId: "wd_1",
      },
    ],
    withdrawals: [
      {
        id: "wd_1",
        programId: "prog_1",
        amount: "300000.00",
        status: WithdrawalStatus.PAID,
      },
    ],
    distributions: [
      {
        id: "dist_1",
        programId: "prog_1",
        amount: "200000.00",
      },
    ],
    reports: [
      {
        id: "rep_1",
        totalDistributed: "200000.00",
        items: [{ distributionId: "dist_1" }],
      },
    ],
    attributions: [
      {
        id: "attr_1",
        donationId: "don_1",
        referralId: "ref_1",
        referral: { programId: "prog_1", fundraiser: { userId: "fr_user_1" } },
      },
    ],
    prayers: [
      { id: "pry_1", status: PrayerStatus.APPROVED, donationId: "don_1" },
      { id: "pry_2", status: PrayerStatus.PENDING, donationId: "don_2" },
    ],
    webhooks: [
      {
        id: "wh_1",
        dedupeKey: "DON-1:settlement:tx1",
        result: WebhookEventResult.PROCESSED,
      },
    ],
  };
}

function asClient(state: ReturnType<typeof makeCleanState>): FinanceVerifyClient {
  return {
    program: { findMany: async () => state.programs },
    donation: { findMany: async () => state.donations },
    zakatTransaction: { findMany: async () => state.zakatTxs },
    financialLedger: { findMany: async () => state.ledgers },
    withdrawal: { findMany: async () => state.withdrawals },
    distribution: { findMany: async () => state.distributions },
    distributionReport: { findMany: async () => state.reports },
    fundraiserAttribution: { findMany: async () => state.attributions },
    donationPrayer: { findMany: async () => state.prayers },
    paymentWebhookEvent: { findMany: async () => state.webhooks },
  } as unknown as FinanceVerifyClient;
}

describe("verify-finance invariants integration", () => {
  it("meluluskan seluruh 10 invarian pada data keuangan konsisten tanpa mutasi", async () => {
    const state = makeCleanState();
    const report = await verifyFinancialInvariants(asClient(state));

    expect(report.passed).toBe(true);
    expect(report.checks).toHaveLength(11);
    expect(report.checks.every((c) => c.passed)).toBe(true);
  });

  it("mendeteksi pelanggaran yang disengaja pada invarian keuangan", async () => {
    const state = makeCleanState();
    // 1. Rusak total program
    state.programs[0]!.collectedAmount = "999999.00";
    // 2. Zakat ledger masuk ke program
    state.ledgers[1]!.programId = "prog_1";
    // 4. Donasi PENDING punya ledger
    state.ledgers.push({
      id: "led_bad",
      entryType: LedgerEntryType.DONATION_IN,
      fundType: FundType.DONATION,
      amount: "100000.00",
      programId: "prog_1",
      referenceType: "Donation",
      referenceId: "don_2",
    });
    // 6. Penyaluran melebihi pencairan PAID & total report tidak cocok
    state.distributions[0]!.amount = "400000.00";
    // 7. Self-referral
    state.attributions[0]!.referral.fundraiser.userId = "user_1";
    // 8. Doa APPROVED pada donasi PENDING
    state.prayers[1]!.status = PrayerStatus.APPROVED;
    // 10. Donasi demo memakai format order nyata
    state.donations[0]!.orderId = "DON-20261201-ABCDE12345";

    const report = await verifyFinancialInvariants(asClient(state));
    expect(report.passed).toBe(false);

    const failedIds = report.checks.filter((c) => !c.passed).map((c) => c.id);
    expect(failedIds).toEqual(expect.arrayContaining([1, 3, 4, 6, 7, 8, 10]));
  });

  it("memverifikasi withdrawal program kategori ZAKAT dan mendeteksi zakat REFUNDED tanpa REFUND_OUT", async () => {
    const state = makeCleanState();
    const paidAt = new Date("2026-12-01T09:00:00Z");
    state.programs.push({
      id: "prog_zakat",
      slug: "demo-program-zakat",
      collectedAmount: "400000.00",
      donorCount: 1,
      category: { type: ProgramCategoryType.ZAKAT },
    });
    state.donations.push({
      id: "don_zakat_prog",
      orderId: "DEMO-20260101-DONZ01",
      programId: "prog_zakat",
      userId: "user_1",
      amount: "400000.00",
      status: DonationStatus.PAID,
      paidAt,
      isDemo: true,
      fundraiserReferralId: null,
    });
    state.ledgers.push(
      {
        id: "led_zprog_in",
        entryType: LedgerEntryType.ZAKAT_IN,
        fundType: FundType.ZAKAT,
        amount: "400000.00",
        programId: "prog_zakat",
        referenceType: "Donation",
        referenceId: "don_zakat_prog",
      },
      {
        id: "led_zprog_wd",
        entryType: LedgerEntryType.WITHDRAWAL_OUT,
        fundType: FundType.ZAKAT,
        amount: "-200000.00",
        programId: "prog_zakat",
        referenceType: "Withdrawal",
        referenceId: "wd_zakat_1",
      },
    );
    state.withdrawals.push({
      id: "wd_zakat_1",
      programId: "prog_zakat",
      amount: "200000.00",
      status: WithdrawalStatus.PAID,
    });

    const cleanReport = await verifyFinancialInvariants(asClient(state));
    expect(cleanReport.passed).toBe(true);

    // Tandai zakat REFUNDED tanpa entri REFUND_OUT
    state.zakatTxs[0]!.status = DonationStatus.REFUNDED;
    const brokenReport = await verifyFinancialInvariants(asClient(state));
    expect(brokenReport.passed).toBe(false);
    expect(brokenReport.checks.find((c) => c.id === 3)?.passed).toBe(false);
  });
});
