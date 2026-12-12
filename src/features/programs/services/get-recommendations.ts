import "server-only";
import { DonationStatus, ProgramStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  mapProgramCard,
  PUBLIC_PROGRAM_CARD_SELECT,
  type ProgramRecordLike,
  type PublicProgramCardItem,
} from "./types";

export interface RecommendationCandidate extends ProgramRecordLike {
  isFeatured: boolean;
}

export interface RecommendedProgramItem extends PublicProgramCardItem {
  reasonLabel: string | null;
}

export interface SelectRecommendationsInput {
  categoryPool: RecommendationCandidate[];
  urgentPool: RecommendationCandidate[];
  fallbackPool: RecommendationCandidate[];
  donatedCategoryIds: string[];
  donatedProgramIds: string[];
  now?: Date;
  limit?: number;
}

function isEligibleProgram(candidate: RecommendationCandidate, now: Date): boolean {
  if (candidate.status !== ProgramStatus.ACTIVE) return false;
  if (candidate.endDate && candidate.endDate.getTime() <= now.getTime()) {
    return false;
  }
  return true;
}

export function selectRecommendedPrograms({
  categoryPool,
  urgentPool,
  fallbackPool,
  donatedCategoryIds,
  donatedProgramIds,
  now = new Date(),
  limit = 5,
}: SelectRecommendationsInput): RecommendedProgramItem[] {
  const maxItems = Math.max(1, limit);
  const categorySet = new Set(donatedCategoryIds);
  const donatedSet = new Set(donatedProgramIds);
  const seen = new Set<string>();
  const results: RecommendedProgramItem[] = [];

  function pushIfEligible(
    candidate: RecommendationCandidate,
    reasonLabel: string | null,
  ) {
    if (results.length >= maxItems) return;
    if (seen.has(candidate.id)) return;
    if (!isEligibleProgram(candidate, now)) return;
    seen.add(candidate.id);
    results.push({
      ...mapProgramCard(candidate),
      reasonLabel,
    });
  }

  // Aturan 1: Kategori yang pernah didonasikan user, namun program belum pernah didonasikan.
  if (categorySet.size > 0) {
    for (const candidate of categoryPool) {
      if (
        categorySet.has(candidate.category.id) &&
        !donatedSet.has(candidate.id)
      ) {
        pushIfEligible(candidate, "Sesuai minat");
      }
      if (results.length >= maxItems) return results;
    }
  }

  // Aturan 2: Program ACTIVE mendesak (endDate terdekat).
  const urgentSorted = [...urgentPool]
    .filter((c) => c.endDate !== null && isEligibleProgram(c, now))
    .sort(
      (a, b) =>
        (a.endDate?.getTime() ?? Number.MAX_SAFE_INTEGER) -
        (b.endDate?.getTime() ?? Number.MAX_SAFE_INTEGER),
    );

  for (const candidate of urgentSorted) {
    pushIfEligible(candidate, "Mendesak");
    if (results.length >= maxItems) return results;
  }

  // Aturan 3: Program ACTIVE unggulan atau terbaru sebagai pengisi.
  const fallbackSorted = [...fallbackPool]
    .filter((c) => isEligibleProgram(c, now))
    .sort((a, b) => {
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      const aTime = a.publishedAt?.getTime() ?? 0;
      const bTime = b.publishedAt?.getTime() ?? 0;
      return bTime - aTime;
    });

  for (const candidate of fallbackSorted) {
    pushIfEligible(candidate, candidate.isFeatured ? "Pilihan" : "Terbaru");
    if (results.length >= maxItems) return results;
  }

  return results;
}

export interface RecommendationsRepository {
  getUserDonationHistoryRefs(userId: string): Promise<
    Array<{
      programId: string;
      categoryId: string;
    }>
  >;
  findCategoryCandidates(
    categoryIds: string[],
    excludeProgramIds: string[],
    now: Date,
    take: number,
  ): Promise<RecommendationCandidate[]>;
  findUrgentCandidates(now: Date, take: number): Promise<RecommendationCandidate[]>;
  findFallbackCandidates(
    now: Date,
    take: number,
  ): Promise<RecommendationCandidate[]>;
}

const RECOMMENDATION_SELECT = {
  ...PUBLIC_PROGRAM_CARD_SELECT,
  isFeatured: true,
} as const;

function activeNotExpiredWhere(now: Date) {
  return {
    status: ProgramStatus.ACTIVE,
    OR: [{ endDate: null }, { endDate: { gt: now } }],
  };
}

const prismaRepo: RecommendationsRepository = {
  async getUserDonationHistoryRefs(userId) {
    const rows = await prisma.donation.findMany({
      where: { userId, status: DonationStatus.PAID },
      select: {
        programId: true,
        program: { select: { categoryId: true } },
      },
      distinct: ["programId"],
    });
    return rows.map((r) => ({
      programId: r.programId,
      categoryId: r.program.categoryId,
    }));
  },
  findCategoryCandidates: (categoryIds, excludeProgramIds, now, take) => {
    if (categoryIds.length === 0) return Promise.resolve([]);
    return prisma.program.findMany({
      where: {
        ...activeNotExpiredWhere(now),
        categoryId: { in: categoryIds },
        ...(excludeProgramIds.length > 0
          ? { id: { notIn: excludeProgramIds } }
          : {}),
      },
      orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
      take,
      select: RECOMMENDATION_SELECT,
    });
  },
  findUrgentCandidates: (now, take) =>
    prisma.program.findMany({
      where: {
        status: ProgramStatus.ACTIVE,
        endDate: { gt: now },
      },
      orderBy: { endDate: "asc" },
      take,
      select: RECOMMENDATION_SELECT,
    }),
  findFallbackCandidates: (now, take) =>
    prisma.program.findMany({
      where: activeNotExpiredWhere(now),
      orderBy: [
        { isFeatured: "desc" },
        { publishedAt: "desc" },
        { createdAt: "desc" },
      ],
      take,
      select: RECOMMENDATION_SELECT,
    }),
};

export async function getRecommendedPrograms(
  userId: string,
  limit = 5,
  repo: RecommendationsRepository = prismaRepo,
  now: Date = new Date(),
): Promise<RecommendedProgramItem[]> {
  const refs = await repo.getUserDonationHistoryRefs(userId);
  const donatedProgramIds = [...new Set(refs.map((r) => r.programId))];
  const donatedCategoryIds = [...new Set(refs.map((r) => r.categoryId))];
  const poolTake = Math.max(limit * 2, 10);

  const [categoryPool, urgentPool, fallbackPool] = await Promise.all([
    repo.findCategoryCandidates(donatedCategoryIds, donatedProgramIds, now, poolTake),
    repo.findUrgentCandidates(now, poolTake),
    repo.findFallbackCandidates(now, poolTake),
  ]);

  return selectRecommendedPrograms({
    categoryPool,
    urgentPool,
    fallbackPool,
    donatedCategoryIds,
    donatedProgramIds,
    now,
    limit,
  });
}
