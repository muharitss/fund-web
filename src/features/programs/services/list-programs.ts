import "server-only";
import { Prisma, ProgramStatus } from "@prisma/client";
import { ACTIVE_VERIFIED_ORGANIZER_WHERE } from "@/features/organizers/services/organizer-profile";
import { prisma } from "@/lib/db/prisma";
import {
  PROGRAM_PAGE_SIZE,
  parseProgramQuery,
  type ProgramQuery,
} from "@/lib/validations/program-query";
import {
  mapProgramCard,
  PUBLIC_PROGRAM_CARD_SELECT,
  type ProgramRecordLike,
  type PublicProgramCardItem,
} from "./types";

export interface ListProgramsResult {
  items: PublicProgramCardItem[];
  total: number;
  page: number;
  totalPages: number;
  query: ProgramQuery;
}

export interface ListProgramsRepository {
  countAndFind: (params: {
    where: Prisma.ProgramWhereInput;
    orderBy: Prisma.ProgramOrderByWithRelationInput[];
    skip: number;
    take: number;
  }) => Promise<{ total: number; items: ProgramRecordLike[] }>;
}

const defaultRepo: ListProgramsRepository = {
  async countAndFind({ where, orderBy, skip, take }) {
    const [total, items] = await Promise.all([
      prisma.program.count({ where }),
      prisma.program.findMany({
        where,
        orderBy,
        skip,
        take,
        select: PUBLIC_PROGRAM_CARD_SELECT,
      }),
    ]);
    return { total, items };
  },
};

export function buildProgramListWhere(
  query: Omit<ProgramQuery, "mendesak"> & { mendesak?: boolean },
  now: Date = new Date(),
): Prisma.ProgramWhereInput {
  const statusFilter =
    query.status === "selesai" ? ProgramStatus.COMPLETED : ProgramStatus.ACTIVE;

  const where: Prisma.ProgramWhereInput = {
    status: statusFilter,
  };

  if (query.kategori) {
    where.category = { type: query.kategori };
  }

  if (query.mendesak) {
    where.isUrgent = true;
  }

  if (query.tag) {
    where.campaignTags = {
      some: { tag: { slug: query.tag, isActive: true } },
    };
  }

  if (query.q && query.q.length >= 2) {
    where.OR = [
      { title: { contains: query.q, mode: "insensitive" } },
      { summary: { contains: query.q, mode: "insensitive" } },
      { organizer: { name: { contains: query.q, mode: "insensitive" } } },
    ];
  }

  if (query.status === "aktif") {
    const activeOrganizerClause: Prisma.ProgramWhereInput = {
      OR: [
        { organizerId: null },
        { organizer: ACTIVE_VERIFIED_ORGANIZER_WHERE },
      ],
    };
    if (query.urut === "mendesak") {
      where.endDate = { gt: now };
      where.AND = [activeOrganizerClause];
    } else {
      where.AND = [
        { OR: [{ endDate: null }, { endDate: { gt: now } }] },
        activeOrganizerClause,
      ];
    }
  } else if (query.urut === "mendesak") {
    where.endDate = { not: null };
  }

  return where;
}

export function buildProgramListOrderBy(
  urut: ProgramQuery["urut"],
): Prisma.ProgramOrderByWithRelationInput[] {
  if (urut === "mendesak") {
    return [{ endDate: "asc" }, { publishedAt: "desc" }];
  }
  if (urut === "terbanyak") {
    return [{ collectedAmount: "desc" }, { publishedAt: "desc" }];
  }
  return [{ publishedAt: "desc" }, { createdAt: "desc" }];
}

export async function listPrograms(
  rawSearchParams: Record<string, string | string[] | undefined>,
  repo: ListProgramsRepository = defaultRepo,
  now: Date = new Date(),
): Promise<ListProgramsResult> {
  const query = parseProgramQuery(rawSearchParams);
  const where = buildProgramListWhere(query, now);
  const orderBy = buildProgramListOrderBy(query.urut);
  const skip = (query.halaman - 1) * PROGRAM_PAGE_SIZE;

  const { total, items } = await repo.countAndFind({
    where,
    orderBy,
    skip,
    take: PROGRAM_PAGE_SIZE,
  });

  const totalPages = Math.max(1, Math.ceil(total / PROGRAM_PAGE_SIZE));

  return {
    items: items.map(mapProgramCard),
    total,
    page: query.halaman,
    totalPages,
    query,
  };
}
