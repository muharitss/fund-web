import "server-only";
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
  findActivePrograms: (take) =>
    prisma.program.findMany({
      where: { status: ProgramStatus.ACTIVE },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take,
      select: PUBLIC_PROGRAM_CARD_SELECT,
    }),
};

export async function getHeroPrograms(
  repo: HomeProgramsRepository = defaultRepo,
): Promise<PublicProgramCardItem[]> {
  const rows = await repo.findActivePrograms(4);
  return rows.map(mapProgramCard);
}

export async function getFeaturedDonationPrograms(
  repo: HomeProgramsRepository = defaultRepo,
): Promise<PublicProgramCardItem[]> {
  const rows = await repo.findActivePrograms(5);
  return rows.map(mapProgramCard);
}
