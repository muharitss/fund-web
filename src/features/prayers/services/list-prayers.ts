import "server-only";
import { DonationStatus, PrayerStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { PUBLIC_PROGRAM_STATUSES } from "@/features/programs/services/types";
import { getPrayerAuthorName } from "@/features/programs/utils/program-metrics";

export interface PublicPrayerItem {
  id: string;
  authorName: string;
  message: string;
  amenCount: number;
  createdAt: Date;
  program: {
    slug: string;
    title: string;
  };
}

export interface PrayerRepository {
  findRecentApproved: (limit: number) => Promise<
    Array<{
      id: string;
      displayName: string;
      isAnonymous: boolean;
      message: string;
      amenCount?: number;
      createdAt: Date;
      program: {
        slug: string;
        title: string;
      };
    }>
  >;
}

const defaultRepo: PrayerRepository = {
  findRecentApproved: (limit) =>
    prisma.donationPrayer.findMany({
      where: {
        status: PrayerStatus.APPROVED,
        OR: [
          { donationId: null },
          { donation: { status: DonationStatus.PAID } },
        ],
        program: {
          status: { in: PUBLIC_PROGRAM_STATUSES },
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        displayName: true,
        isAnonymous: true,
        message: true,
        amenCount: true,
        createdAt: true,
        program: {
          select: {
            slug: true,
            title: true,
          },
        },
      },
    }),
};

export async function getRecentPublicPrayers(
  limit = 6,
  repo: PrayerRepository = defaultRepo,
): Promise<PublicPrayerItem[]> {
  const rows = await repo.findRecentApproved(limit);
  return rows.map((row) => ({
    id: row.id,
    authorName: getPrayerAuthorName(row.displayName, row.isAnonymous),
    message: row.message,
    amenCount: row.amenCount ?? 0,
    createdAt: row.createdAt,
    program: row.program,
  }));
}
