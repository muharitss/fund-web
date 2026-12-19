import "server-only";
import { ProgramStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

const VALID_PROGRAM_STATUSES: ReadonlySet<string> = new Set(
  Object.values(ProgramStatus),
);

export function parseOrganizerProgramStatusFilter(
  raw?: string,
): ProgramStatus | undefined {
  if (!raw || !VALID_PROGRAM_STATUSES.has(raw)) return undefined;
  return raw as ProgramStatus;
}

export interface OrganizerDashboardSummary {
  totalPrograms: number;
  countsByStatus: Record<ProgramStatus, number>;
  totalCollectedAmount: string;
  totalDonorCount: number;
}

export interface OrganizerProgramListItem {
  id: string;
  slug: string;
  title: string;
  status: ProgramStatus;
  targetAmount: string;
  collectedAmount: string;
  donorCount: number;
  categoryName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrganizerProgramListResult {
  items: OrganizerProgramListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface OrganizerProgramsRepository {
  countByStatus(organizerId: string): Promise<Array<{ status: ProgramStatus; count: number }>>;
  sumPaidDonationsForOrganizer(organizerId: string): Promise<{
    totalAmount: string;
    donorCount: number;
  }>;
  findProgramsPage(input: {
    organizerId: string;
    status?: ProgramStatus;
    skip: number;
    take: number;
  }): Promise<{
    total: number;
    rows: Array<{
      id: string;
      slug: string;
      title: string;
      status: ProgramStatus;
      targetAmount: { toString(): string };
      collectedAmount: { toString(): string };
      donorCount: number;
      categoryName: string;
      createdAt: Date;
      updatedAt: Date;
    }>;
  }>;
}

const prismaRepo: OrganizerProgramsRepository = {
  countByStatus: async (organizerId) => {
    const grouped = await prisma.program.groupBy({
      by: ["status"],
      where: { organizerId },
      _count: { _all: true },
    });
    return grouped.map((row) => ({
      status: row.status,
      count: row._count._all,
    }));
  },
  sumPaidDonationsForOrganizer: async (organizerId) => {
    const agg = await prisma.program.aggregate({
      where: { organizerId },
      _sum: { collectedAmount: true, donorCount: true },
    });
    return {
      totalAmount: agg._sum.collectedAmount?.toString() ?? "0",
      donorCount: agg._sum.donorCount ?? 0,
    };
  },
  findProgramsPage: async ({ organizerId, status, skip, take }) => {
    const where = status ? { organizerId, status } : { organizerId };
    const [total, rows] = await Promise.all([
      prisma.program.count({ where }),
      prisma.program.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        select: {
          id: true,
          slug: true,
          title: true,
          status: true,
          targetAmount: true,
          collectedAmount: true,
          donorCount: true,
          createdAt: true,
          updatedAt: true,
          category: { select: { name: true } },
        },
      }),
    ]);

    return {
      total,
      rows: rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        status: row.status,
        targetAmount: row.targetAmount.toString(),
        collectedAmount: row.collectedAmount.toString(),
        donorCount: row.donorCount,
        categoryName: row.category.name,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      })),
    };
  },
};

export async function getOrganizerDashboardSummary(
  organizerId: string,
  repo: OrganizerProgramsRepository = prismaRepo,
): Promise<OrganizerDashboardSummary> {
  const [counts, paid] = await Promise.all([
    repo.countByStatus(organizerId),
    repo.sumPaidDonationsForOrganizer(organizerId),
  ]);

  const countsByStatus: Record<ProgramStatus, number> = {
    DRAFT: 0,
    PENDING: 0,
    APPROVED: 0,
    ACTIVE: 0,
    COMPLETED: 0,
    REJECTED: 0,
    SUSPENDED: 0,
  };

  let totalPrograms = 0;
  for (const row of counts) {
    countsByStatus[row.status] = row.count;
    totalPrograms += row.count;
  }

  return {
    totalPrograms,
    countsByStatus,
    totalCollectedAmount: paid.totalAmount,
    totalDonorCount: paid.donorCount,
  };
}

export async function listOrganizerPrograms(
  organizerId: string,
  options: { status?: ProgramStatus; page?: number; pageSize?: number } = {},
  repo: OrganizerProgramsRepository = prismaRepo,
): Promise<OrganizerProgramListResult> {
  const pageSize = Math.min(Math.max(options.pageSize ?? 10, 1), 50);
  const page = Math.max(options.page ?? 1, 1);
  const skip = (page - 1) * pageSize;

  const pageData = await repo.findProgramsPage({
    organizerId,
    status: options.status,
    skip,
    take: pageSize,
  });

  return {
    items: pageData.rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      status: row.status,
      targetAmount: row.targetAmount.toString(),
      collectedAmount: row.collectedAmount.toString(),
      donorCount: row.donorCount,
      categoryName: row.categoryName,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    })),
    total: pageData.total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(pageData.total / pageSize)),
  };
}
