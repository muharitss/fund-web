import { DonationStatus, ZakatType } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  buildDailyDonationTrend,
  buildDailyDonationTrendFromBuckets,
  getAdminOverview,
  type AdminOverviewRepository,
} from "@/features/admin/services/get-overview";

describe("Admin overview aggregation & consistency", () => {
  it("keeps zakat and donation totals separate and flags collectedAmount mismatch", async () => {
    const now = new Date("2026-12-12T10:00:00.000Z");
    const repo: AdminOverviewRepository = {
      getDonationPaidSummary: async () => ({ totalAmount: "250000", count: 2 }),
      getZakatPaidSummary: async () => ({ totalAmount: "500000", count: 1 }),
      getOperationalCounts: async () => ({
        activePrograms: 3,
        pendingPrograms: 1,
        pendingOrganizers: 2,
        pendingWithdrawals: 1,
        pendingPrayers: 4,
      }),
      findPaidDonationsSince: async () => [
        {
          amount: "100000",
          paidAt: new Date("2026-12-12T01:00:00.000Z"),
          createdAt: new Date("2026-12-12T00:30:00.000Z"),
        },
        {
          amount: "150000",
          paidAt: new Date("2026-12-11T18:00:00.000Z"), // 2026-12-12 01:00 WIB
          createdAt: new Date("2026-12-11T17:30:00.000Z"),
        },
      ],
      findRecentDonations: async () => [
        {
          id: "d1",
          orderId: "DON-1",
          donorName: "Ahmad",
          isAnonymous: false,
          amount: "150000",
          status: DonationStatus.PAID,
          createdAt: new Date("2026-12-12T09:00:00.000Z"),
          program: { title: "Wakaf Sumur" },
        },
      ],
      findRecentZakat: async () => [
        {
          id: "z1",
          orderId: "ZAK-1",
          muzakkiName: "Budi",
          isAnonymous: true,
          zakatType: ZakatType.MAAL,
          amount: "500000",
          status: DonationStatus.PAID,
          createdAt: new Date("2026-12-12T09:30:00.000Z"),
        },
      ],
      findOldestPendingPrograms: async () => [
        {
          id: "p1",
          title: "Program Lama",
          createdAt: new Date("2026-12-01T00:00:00.000Z"),
        },
      ],
      findOldestPendingOrganizers: async () => [
        {
          id: "o1",
          name: "Yayasan Amanah",
          updatedAt: new Date("2026-12-02T00:00:00.000Z"),
        },
      ],
      findOldestPendingWithdrawals: async () => [
        {
          id: "w1",
          amount: "100000",
          createdAt: new Date("2026-12-03T00:00:00.000Z"),
          program: { title: "Program Lama" },
        },
      ],
      getProgramPaidComparisons: async () => [
        {
          programId: "p-ok",
          title: "Program Konsisten",
          collectedAmount: "100000.00",
          paidDonationsSum: "100000",
        },
        {
          programId: "p-bad",
          title: "Program Selisih",
          collectedAmount: "200000",
          paidDonationsSum: "150000",
        },
      ],
    };

    const result = await getAdminOverview({ repo, now });

    expect(result.donationsPaid).toEqual({ totalAmount: "250000", count: 2 });
    expect(result.zakatPaid).toEqual({ totalAmount: "500000", count: 1 });
    expect(result.recentTransactions[0]?.orderId).toBe("ZAK-1");
    expect(result.recentTransactions[0]?.actorName).toContain("Anonim");
    expect(result.oldestReviewQueue.map((item) => item.id)).toEqual([
      "p1",
      "o1",
      "w1",
    ]);
    expect(result.consistencyIssues).toHaveLength(1);
    expect(result.consistencyIssues[0]?.programId).toBe("p-bad");

    const trend = buildDailyDonationTrend(
      await repo.findPaidDonationsSince(now),
      now,
      30,
    );
    expect(trend).toHaveLength(30);
    expect(trend[29]?.amount).toBe("250000");
    expect(trend[29]?.count).toBe(2);
  });

  it("supports DB-aggregated daily buckets and allows valid ADJUSTMENT entries in consistency check", async () => {
    const now = new Date("2026-12-12T10:00:00.000Z");
    const repo: AdminOverviewRepository = {
      getDonationPaidSummary: async () => ({ totalAmount: "100000", count: 1 }),
      getZakatPaidSummary: async () => ({ totalAmount: "0", count: 0 }),
      getOperationalCounts: async () => ({
        activePrograms: 1,
        pendingPrograms: 0,
        pendingOrganizers: 0,
        pendingWithdrawals: 0,
        pendingPrayers: 0,
      }),
      getDailyPaidDonationBuckets: async () => [
        { dateKey: "2026-12-12", totalAmount: "100000.00", count: 1 },
      ],
      findPaidDonationsSince: async () => {
        throw new Error("should not scan raw donations when buckets query exists");
      },
      findRecentDonations: async () => [],
      findRecentZakat: async () => [],
      findOldestPendingPrograms: async () => [],
      findOldestPendingOrganizers: async () => [],
      findOldestPendingWithdrawals: async () => [],
      getProgramPaidComparisons: async () => [
        {
          programId: "p-adj",
          title: "Program Dengan Adjustment",
          collectedAmount: "110000",
          paidDonationsSum: "100000",
          adjustmentsSum: "10000",
        },
      ],
    };

    const result = await getAdminOverview({ repo, now });
    expect(result.consistencyIssues).toEqual([]);
    expect(result.dailyTrend).toHaveLength(30);
    expect(result.dailyTrend[29]?.amount).toBe("100000");
    expect(result.dailyTrend[29]?.count).toBe(1);

    const directTrend = buildDailyDonationTrendFromBuckets(
      [{ dateKey: "2026-12-12", totalAmount: "50000.50", count: 2 }],
      now,
      30,
    );
    expect(directTrend[29]?.amount).toBe("50000.50");
  });
});
