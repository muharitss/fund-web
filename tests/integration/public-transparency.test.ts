import { FundType, LedgerEntryType, ProgramCategoryType } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  getPublicTransparencySummary,
  type TransparencyRepository,
} from "@/features/ledger/services/get-public-transparency";
import { DEFAULT_SITE_SETTINGS } from "@/features/settings/services/get-site-settings";

describe("public transparency integration", () => {
  it("separates DONATION and ZAKAT ledger balances, builds category breakdown, and omits PII", async () => {
    const repo: TransparencyRepository = {
      async getLedgerGrouped() {
        return [
          {
            fundType: FundType.DONATION,
            entryType: LedgerEntryType.DONATION_IN,
            amountSum: "1000000.00",
          },
          {
            fundType: FundType.DONATION,
            entryType: LedgerEntryType.WITHDRAWAL_OUT,
            amountSum: "-300000.00",
          },
          {
            fundType: FundType.ZAKAT,
            entryType: LedgerEntryType.ZAKAT_IN,
            amountSum: "500000.00",
          },
        ];
      },
      async getPaidDonationsSummary() {
        return [
          {
            categoryType: ProgramCategoryType.AL_QURAN,
            amount: "400000.00",
            isDemo: false,
          },
          {
            categoryType: ProgramCategoryType.WAKAF,
            amount: "600000.00",
            isDemo: false,
          },
        ];
      },
      async getPaidZakatSummary() {
        return [{ amount: "500000.00", isDemo: false }];
      },
      async getDistributionsByFundType() {
        return [
          { fundType: FundType.DONATION, amountSum: "250000.00" },
          { fundType: FundType.ZAKAT, amountSum: "100000.00" },
        ];
      },
      async getLatestPublishedReports() {
        return [
          {
            id: "rep-1",
            title: "Penyaluran Tahap 1",
            summary: "Disalurkan kepada penerima manfaat",
            totalDistributed: "250000.00",
            publishedAt: new Date("2026-12-15T00:00:00.000Z"),
            isDemo: false,
            program: { slug: "wakaf-quran", title: "Wakaf Al-Qur'an" },
          },
        ];
      },
    };

    const result = await getPublicTransparencySummary({
      repo,
      getSettings: async () => DEFAULT_SITE_SETTINGS,
    });

    expect(result.donationFund).toEqual({
      fundType: FundType.DONATION,
      collectedAmount: "1000000",
      disbursedOrDistributedAmount: "300000",
      distributedAmount: "250000",
      recordedBalance: "700000",
    });

    expect(result.zakatFund).toEqual({
      fundType: FundType.ZAKAT,
      collectedAmount: "500000",
      disbursedOrDistributedAmount: "100000",
      distributedAmount: "100000",
      recordedBalance: "500000",
    });

    expect(result.categoryBreakdown).toEqual([
      {
        category: ProgramCategoryType.AL_QURAN,
        label: "Al-Qur'an",
        collectedAmount: "400000",
        transactionCount: 1,
      },
      {
        category: ProgramCategoryType.SEDEKAH,
        label: "Sedekah",
        collectedAmount: "0",
        transactionCount: 0,
      },
      {
        category: ProgramCategoryType.WAKAF,
        label: "Wakaf",
        collectedAmount: "600000",
        transactionCount: 1,
      },
      {
        category: ProgramCategoryType.ZAKAT,
        label: "Zakat",
        collectedAmount: "500000",
        transactionCount: 1,
      },
    ]);
    expect(result.recentReports).toHaveLength(1);
  });
});
