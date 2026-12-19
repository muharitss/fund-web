import "server-only";
import { DonationStatus, ProgramStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { formatMoneyCents, toMoneyCents } from "@/lib/utils/money";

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
  customTitle?: string | null;
  personalStory?: string | null;
  personalTarget?: string | null;
  isPublished?: boolean;
  moderatedNote?: string | null;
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
      customTitle?: string | null;
      personalStory?: string | null;
      personalTarget?: string | null;
      isPublished?: boolean;
      moderatedNote?: string | null;
      paidAmount: string;
      paidCount: number;
    }>
  >;
  listActivePrograms(): Promise<Array<{ id: string; title: string; slug: string }>>;
}

const prismaRepo: FundraiserStatsRepository = {
  findProfileByUserId: async (userId) => {
    const row = await prisma.fundraiserProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        displayName: true,
        referralCode: true,
        isActive: true,
        user: { select: { isActive: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      displayName: row.displayName,
      referralCode: row.referralCode,
      isActive: row.isActive && row.user.isActive,
    };
  },
  listReferralsWithPaidDonations: async (fundraiserId) => {
    const rows = await prisma.fundraiserReferral.findMany({
      where: { fundraiserId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        code: true,
        clickCount: true,
        customTitle: true,
        personalStory: true,
        personalTarget: true,
        isPublished: true,
        moderatedNote: true,
        programId: true,
        program: {
          select: { slug: true, title: true, status: true },
        },
      },
    });

    const referralIds = rows.map((row) => row.id);
    const statsByReferralId = new Map<string, { paidAmount: string; paidCount: number }>();
    if (referralIds.length > 0) {
      const grouped = await prisma.donation.groupBy({
        by: ["fundraiserReferralId"],
        where: {
          status: DonationStatus.PAID,
          fundraiserReferralId: { in: referralIds },
          fundraiserAttribution: { isNot: null },
        },
        _sum: { amount: true },
        _count: { _all: true },
      });
      for (const item of grouped) {
        if (!item.fundraiserReferralId) continue;
        statsByReferralId.set(item.fundraiserReferralId, {
          paidAmount: item._sum.amount?.toString() ?? "0",
          paidCount: item._count._all,
        });
      }
    }

    return rows.map((row) => {
      const stats = statsByReferralId.get(row.id);
      return {
        id: row.id,
        code: row.code,
        clickCount: row.clickCount,
        programId: row.programId,
        programSlug: row.program.slug,
        programTitle: row.program.title,
        programStatus: row.program.status,
        customTitle: row.customTitle,
        personalStory: row.personalStory,
        personalTarget: row.personalTarget?.toString() ?? null,
        isPublished: row.isPublished,
        moderatedNote: row.moderatedNote,
        paidAmount: stats?.paidAmount ?? "0",
        paidCount: stats?.paidCount ?? 0,
      };
    });
  },
  listActivePrograms: () =>
    prisma.program.findMany({
      where: { status: ProgramStatus.ACTIVE },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 50,
      select: { id: true, title: true, slug: true },
    }),
};

export async function getFundraiserDashboard(
  userId: string,
  repo: FundraiserStatsRepository = prismaRepo,
): Promise<FundraiserDashboardData | null> {
  const profile = await repo.findProfileByUserId(userId);
  if (!profile || !profile.isActive) return null;

  const [rawReferrals, availablePrograms] = await Promise.all([
    repo.listReferralsWithPaidDonations(profile.id),
    repo.listActivePrograms(),
  ]);

  let grandTotalCents = 0n;
  let totalPaidDonors = 0;
  let totalClicks = 0;

  const referrals: FundraiserReferralProgramStats[] = rawReferrals.map((row) => {
    const paidCents = toMoneyCents(row.paidAmount);
    grandTotalCents += paidCents;
    totalPaidDonors += row.paidCount;
    totalClicks += row.clickCount;

    return {
      referralId: row.id,
      code: row.code,
      programId: row.programId,
      programSlug: row.programSlug,
      programTitle: row.programTitle,
      programStatus: row.programStatus,
      clickCount: row.clickCount,
      paidAmount: formatMoneyCents(paidCents),
      paidCount: row.paidCount,
      customTitle: row.customTitle ?? null,
      personalStory: row.personalStory ?? null,
      personalTarget: row.personalTarget ?? null,
      isPublished: row.isPublished ?? true,
      moderatedNote: row.moderatedNote ?? null,
    };
  });

  return {
    profile,
    totalPaidAmount: formatMoneyCents(grandTotalCents),
    totalPaidDonors,
    totalClicks,
    referrals,
    availablePrograms,
  };
}
