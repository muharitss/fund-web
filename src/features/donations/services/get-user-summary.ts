import "server-only";
import { DonationStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface UserDonationSummary {
  donationPaidTotal: string;
  donationPaidCount: number;
  supportedProgramsCount: number;
  lastDonationAt: Date | null;
  zakatPaidTotal: string;
  zakatPaidCount: number;
}

export interface UserSummaryRepository {
  getAggregates(userId: string): Promise<{
    donationPaidTotal: string;
    donationPaidCount: number;
    supportedProgramsCount: number;
    lastDonationAt: Date | null;
    zakatPaidTotal: string;
    zakatPaidCount: number;
  }>;
}

const prismaRepo: UserSummaryRepository = {
  async getAggregates(userId) {
    const [donationAgg, programGroups, zakatAgg] = await Promise.all([
      prisma.donation.aggregate({
        where: { userId, status: DonationStatus.PAID },
        _sum: { amount: true },
        _count: { _all: true },
        _max: { paidAt: true, createdAt: true },
      }),
      prisma.donation.groupBy({
        by: ["programId"],
        where: { userId, status: DonationStatus.PAID },
      }),
      prisma.zakatTransaction.aggregate({
        where: { userId, status: DonationStatus.PAID },
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);

    const donationPaidCount = donationAgg._count._all;
    return {
      donationPaidTotal: donationAgg._sum.amount?.toString() ?? "0",
      donationPaidCount,
      supportedProgramsCount: programGroups.length,
      lastDonationAt:
        donationPaidCount > 0
          ? (donationAgg._max.paidAt ?? donationAgg._max.createdAt ?? null)
          : null,
      zakatPaidTotal: zakatAgg._sum.amount?.toString() ?? "0",
      zakatPaidCount: zakatAgg._count._all,
    };
  },
};

export async function getUserSummary(
  userId: string,
  repo: UserSummaryRepository = prismaRepo,
): Promise<UserDonationSummary> {
  return repo.getAggregates(userId);
}
