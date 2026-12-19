import "server-only";
import { cache } from "react";
import { ProgramStatus } from "@prisma/client";
import { ACTIVE_VERIFIED_ORGANIZER_WHERE } from "@/features/organizers/services/organizer-profile";
import { prisma } from "@/lib/db/prisma";
import {
  mapProgramCard,
  PUBLIC_PROGRAM_CARD_SELECT,
  type ProgramRecordLike,
  type PublicProgramCardItem,
} from "./types";

export interface HomeProgramsRepository {
  findActivePrograms: (take: number) => Promise<ProgramRecordLike[]>;
  findHeroPrograms?: (take: number) => Promise<ProgramRecordLike[]>;
}

const defaultRepo: HomeProgramsRepository = {
  findActivePrograms: (take) => {
    const now = new Date();
    return prisma.program.findMany({
      where: {
        status: ProgramStatus.ACTIVE,
        AND: [
          { OR: [{ endDate: null }, { endDate: { gt: now } }] },
          {
            OR: [
              { organizerId: null },
              { organizer: ACTIVE_VERIFIED_ORGANIZER_WHERE },
            ],
          },
        ],
      },
      orderBy: [{ isUrgent: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
      take,
      select: PUBLIC_PROGRAM_CARD_SELECT,
    });
  },
  findHeroPrograms: (take) => {
    const now = new Date();
    return prisma.program.findMany({
      where: {
        status: ProgramStatus.ACTIVE,
        AND: [
          { OR: [{ endDate: null }, { endDate: { gt: now } }] },
          {
            OR: [
              { organizerId: null },
              { organizer: ACTIVE_VERIFIED_ORGANIZER_WHERE },
            ],
          },
        ],
      },
      orderBy: [
        { heroOrder: { sort: "asc", nulls: "last" } },
        { publishedAt: "desc" },
        { createdAt: "desc" },
      ],
      take,
      select: PUBLIC_PROGRAM_CARD_SELECT,
    });
  },
};

const getCachedActiveHomePrograms = cache(() =>
  defaultRepo.findActivePrograms(5),
);

const getCachedHeroPrograms = cache(() =>
  defaultRepo.findHeroPrograms!(4),
);

export function sortHeroPrograms(rows: ProgramRecordLike[]): ProgramRecordLike[] {
  return [...rows].sort((a, b) => {
    const ao = a.heroOrder ?? Number.POSITIVE_INFINITY;
    const bo = b.heroOrder ?? Number.POSITIVE_INFINITY;
    if (ao !== bo) return ao - bo;
    const ap = a.publishedAt?.getTime() ?? 0;
    const bp = b.publishedAt?.getTime() ?? 0;
    return bp - ap;
  });
}

export async function getHeroPrograms(
  repo: HomeProgramsRepository = defaultRepo,
): Promise<PublicProgramCardItem[]> {
  if (repo === defaultRepo) {
    const rows = await getCachedHeroPrograms();
    return rows.map(mapProgramCard);
  }
  const rows = repo.findHeroPrograms
    ? await repo.findHeroPrograms(4)
    : sortHeroPrograms(await repo.findActivePrograms(4)).slice(0, 4);
  return rows.map(mapProgramCard);
}

export async function getFeaturedDonationPrograms(
  repo: HomeProgramsRepository = defaultRepo,
): Promise<PublicProgramCardItem[]> {
  const rows =
    repo === defaultRepo
      ? await getCachedActiveHomePrograms()
      : await repo.findActivePrograms(5);
  return rows.map(mapProgramCard);
}
