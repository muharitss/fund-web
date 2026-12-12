import "server-only";
import { DonationStatus, ProgramStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface FundraiserReferralProgramStats {
  referralId: string;
  code: string;
  programId: string;
  programSlug: string;
  programTitle: string;
  programStatus: ProgramStatus;
  clickCount: number;
  paidAmount: string;
  paidCount: number;
}

export interface FundraiserDashboardData {
  profile: {
    id: string;
    displayName: string;
    referralCode: string;
    isActive: boolean;
  };
  totalPaidAmount: string;
  totalPaidDonors: number;
  totalClicks: number;
  referrals: FundraiserReferralProgramStats[];
  availablePrograms: Array<{
    id: string;
    title: string;
    slug: string;
  }>;
}

export interface FundraiserStatsRepository {
  findProfileByUserId(userId: string): Promise<{
    id: string;
    displayName: string;
    referralCode: string;
    isActive: boolean;
  } | null>;
  listReferralsWithPaidDonations(fundraiserId: string): Promise<
    Array<{
      id: string;
      code: string;
      clickCount: number;
      programId: string;
      programSlug: string;
      programTitle: string;
      programStatus: ProgramStatus;
      paidDonations: Array<{ amount: { toString(): string } }>;
    }>
  >;
  listActivePrograms(): Promise<Array<{ id: string; title: string; slug: string }>>;
}

const prismaRepo: FundraiserStatsRepository = {
  findProfileByUserId: (userId) =>
    prisma.fundraiserProfile.findUnique({
      where: { userId },
      select: { id: true, displayName: true, referralCode: true, isActive: true },
    }),
  listReferralsWithPaidDonations: async (fundraiserId) => {
    const rows = await prisma.fundraiserReferral.findMany({
      where: { fundraiserId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        code: true,
        clickCount: true,
        programId: true,
        program: {
          select: { slug: true, title: true, status: true },
        },
        attributions: {
          where: {
            donation: { status: DonationStatus.PAID },
          },
          select: {
            donation: { select: { amount: true } },
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      code: row.code,
      clickCount: row.clickCount,
      programId: row.programId,
      programSlug: row.program.slug,
      programTitle: row.program.title,
      programStatus: row.program.status,
      paidDonations: row.attributions.map((a) => ({ amount: a.donation.amount })),
    }));
  },
  listActivePrograms: () =>
    prisma.program.findMany({
      where: { status: ProgramStatus.ACTIVE },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 50,
      select: { id: true, title: true, slug: true },
    }),
};

function sumAmounts(items: Array<{ amount: { toString(): string } }>): string {
  let total = 0n;
  for (const item of items) {
    const [intPart = "0"] = item.amount.toString().split(".");
    total += BigInt(intPart || "0");
  }
  return total.toString();
}

export async function getFundraiserDashboard(
  userId: string,
  repo: FundraiserStatsRepository = prismaRepo,
): Promise<FundraiserDashboardData | null> {
  const profile = await repo.findProfileByUserId(userId);
  if (!profile) return null;

  const [rawReferrals, availablePrograms] = await Promise.all([
    repo.listReferralsWithPaidDonations(profile.id),
    repo.listActivePrograms(),
  ]);

  let grandTotal = 0n;
  let totalPaidDonors = 0;
  let totalClicks = 0;

  const referrals: FundraiserReferralProgramStats[] = rawReferrals.map((row) => {
    const paidAmount = sumAmounts(row.paidDonations);
    grandTotal += BigInt(paidAmount);
    totalPaidDonors += row.paidDonations.length;
    totalClicks += row.clickCount;

    return {
      referralId: row.id,
      code: row.code,
      programId: row.programId,
      programSlug: row.programSlug,
      programTitle: row.programTitle,
      programStatus: row.programStatus,
      clickCount: row.clickCount,
      paidAmount,
      paidCount: row.paidDonations.length,
    };
  });

  return {
    profile,
    totalPaidAmount: grandTotal.toString(),
    totalPaidDonors,
    totalClicks,
    referrals,
    availablePrograms,
  };
}
