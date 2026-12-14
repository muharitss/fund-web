import "server-only";
import { cache } from "react";
import { ProgramStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  mapProgramCard,
  PUBLIC_PROGRAM_CARD_SELECT,
  type ProgramRecordLike,
  type PublicProgramCardItem,
} from "./types";

export interface HomeProgramsRepository {
  findActivePrograms: (take: number) => Promise<ProgramRecordLike[]>;
}

const defaultRepo: HomeProgramsRepository = {
  findActivePrograms: (take) => {
    const now = new Date();
    return prisma.program.findMany({
      where: {
        status: ProgramStatus.ACTIVE,
        OR: [{ endDate: null }, { endDate: { gt: now } }],
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take,
      select: PUBLIC_PROGRAM_CARD_SELECT,
    });
  },
};

const getCachedActiveHomePrograms = cache(() =>
  defaultRepo.findActivePrograms(5),
);

export async function getHeroPrograms(
  repo: HomeProgramsRepository = defaultRepo,
): Promise<PublicProgramCardItem[]> {
  const rows =
    repo === defaultRepo
      ? (await getCachedActiveHomePrograms()).slice(0, 4)
      : await repo.findActivePrograms(4);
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
