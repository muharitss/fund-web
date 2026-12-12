import { DonationStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  getUserSummary,
  type UserSummaryRepository,
} from "@/features/donations/services/get-user-summary";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

function createInMemorySummaryRepo(
  donations: Array<{
    userId: string;
    programId: string;
    amount: number;
    status: DonationStatus;
    paidAt: Date | null;
    createdAt: Date;
  }>,
  zakat: Array<{
    userId: string;
    amount: number;
    status: DonationStatus;
  }>,
): UserSummaryRepository {
  return {
    async getAggregates(userId) {
      const paidDonations = donations.filter(
        (d) => d.userId === userId && d.status === DonationStatus.PAID,
      );
      const paidZakat = zakat.filter(
        (z) => z.userId === userId && z.status === DonationStatus.PAID,
      );
      const donationSum = paidDonations.reduce((acc, d) => acc + d.amount, 0);
      const zakatSum = paidZakat.reduce((acc, z) => acc + z.amount, 0);
      const programIds = new Set(paidDonations.map((d) => d.programId));
      const latest = paidDonations.reduce<Date | null>((max, d) => {
        const dt = d.paidAt ?? d.createdAt;
        return !max || dt.getTime() > max.getTime() ? dt : max;
      }, null);

      return {
        donationPaidTotal: String(donationSum),
        donationPaidCount: paidDonations.length,
        supportedProgramsCount: programIds.size,
        lastDonationAt: latest,
        zakatPaidTotal: String(zakatSum),
        zakatPaidCount: paidZakat.length,
      };
    },
  };
}

describe("getUserSummary integration", () => {
  it("counts only PAID transactions for the user and separates zakat from donations", async () => {
    const repo = createInMemorySummaryRepo(
      [
        {
          userId: "u1",
          programId: "p1",
          amount: 100000,
          status: DonationStatus.PAID,
          paidAt: new Date("2026-12-01T10:00:00Z"),
          createdAt: new Date("2026-12-01T09:00:00Z"),
        },
        {
          userId: "u1",
          programId: "p1",
          amount: 50000,
          status: DonationStatus.PAID,
          paidAt: new Date("2026-12-10T10:00:00Z"),
          createdAt: new Date("2026-12-10T09:00:00Z"),
        },
        {
          userId: "u1",
          programId: "p2",
          amount: 200000,
          status: DonationStatus.PENDING,
          paidAt: null,
          createdAt: new Date("2026-12-11T09:00:00Z"),
        },
        {
          userId: "u1",
          programId: "p3",
          amount: 300000,
          status: DonationStatus.FAILED,
          paidAt: null,
          createdAt: new Date("2026-12-11T09:00:00Z"),
        },
        {
          userId: "u2",
          programId: "p4",
          amount: 999000,
          status: DonationStatus.PAID,
          paidAt: new Date("2026-12-12T10:00:00Z"),
          createdAt: new Date("2026-12-12T09:00:00Z"),
        },
      ],
      [
        { userId: "u1", amount: 250000, status: DonationStatus.PAID },
        { userId: "u1", amount: 150000, status: DonationStatus.EXPIRED },
        { userId: "u2", amount: 500000, status: DonationStatus.PAID },
      ],
    );

    const summary = await getUserSummary("u1", repo);

    expect(summary.donationPaidTotal).toBe("150000");
    expect(summary.donationPaidCount).toBe(2);
    expect(summary.supportedProgramsCount).toBe(1);
    expect(summary.lastDonationAt).toEqual(new Date("2026-12-10T10:00:00Z"));
    expect(summary.zakatPaidTotal).toBe("250000");
    expect(summary.zakatPaidCount).toBe(1);
  });

  it("handles zero history safely without errors", async () => {
    const repo = createInMemorySummaryRepo([], []);
    const summary = await getUserSummary("u_empty", repo);

    expect(summary).toEqual({
      donationPaidTotal: "0",
      donationPaidCount: 0,
      supportedProgramsCount: 0,
      lastDonationAt: null,
      zakatPaidTotal: "0",
      zakatPaidCount: 0,
    });
  });
});
