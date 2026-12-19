import "server-only";
import { cache } from "react";
import {
  DistributionReportStatus,
  OrganizerType,
} from "@prisma/client";
import { ACTIVE_VERIFIED_ORGANIZER_WHERE } from "@/features/organizers/services/organizer-profile";
import {
  mapProgramCard,
  PUBLIC_PROGRAM_CARD_SELECT,
  PUBLIC_PROGRAM_STATUSES,
  type ProgramRecordLike,
  type PublicProgramCardItem,
} from "@/features/programs/services/types";
import { sanitizeHttpUrl } from "@/features/settings/services/get-site-settings";
import { prisma } from "@/lib/db/prisma";

export const PUBLIC_ORGANIZER_PROGRAMS_PAGE_SIZE = 10;
export const PUBLIC_ORGANIZER_PROGRAMS_MAX_PAGE_SIZE = 30;

export interface PublicOrganizerDTO {
  id: string;
  type: OrganizerType;
  name: string;
  description: string;
  address: string;
  websiteUrl: string | null;
  logoUrl: string | null;
  verifiedAt: Date | null;
  stats: {
    programCount: number;
    totalDonorCount: number;
    publishedReportCount: number;
  };
  pagination: {
    page: number;
    pageSize: number;
    totalPages: number;
  };
  programs: PublicProgramCardItem[];
}

export interface PublicOrganizerRepository {
  findApprovedById(id: string): Promise<{
    id: string;
    type: OrganizerType;
    name: string;
    description: string;
    address: string;
    websiteUrl: string | null;
    logoUrl: string | null;
    verifiedAt: Date | null;
  } | null>;
  findPublicPrograms(
    organizerId: string,
    pagination: { skip: number; take: number },
  ): Promise<ProgramRecordLike[]>;
  aggregatePublicProgramStats(organizerId: string): Promise<{
    programCount: number;
    totalDonorCount: number;
  }>;
  countPublishedReports(organizerId: string): Promise<number>;
}

const prismaRepo: PublicOrganizerRepository = {
  findApprovedById: (id) =>
    prisma.organizerProfile.findFirst({
      where: {
        id,
        ...ACTIVE_VERIFIED_ORGANIZER_WHERE,
      },
      select: {
        id: true,
        type: true,
        name: true,
        description: true,
        address: true,
        websiteUrl: true,
        logoUrl: true,
        verifiedAt: true,
      },
    }),
  findPublicPrograms: (organizerId, pagination) =>
    prisma.program.findMany({
      where: {
        organizerId,
        status: { in: PUBLIC_PROGRAM_STATUSES },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      skip: pagination.skip,
      take: pagination.take,
      select: PUBLIC_PROGRAM_CARD_SELECT,
    }),
  async aggregatePublicProgramStats(organizerId) {
    const agg = await prisma.program.aggregate({
      where: {
        organizerId,
        status: { in: PUBLIC_PROGRAM_STATUSES },
      },
      _count: { _all: true },
      _sum: { donorCount: true },
    });
    return {
      programCount: agg._count._all,
      totalDonorCount: agg._sum.donorCount ?? 0,
    };
  },
  countPublishedReports: (organizerId) =>
    prisma.distributionReport.count({
      where: {
        status: DistributionReportStatus.PUBLISHED,
        program: {
          organizerId,
          status: { in: PUBLIC_PROGRAM_STATUSES },
        },
      },
    }),
};

async function loadPublicOrganizerById(
  cleanId: string,
  page: number,
  pageSize: number,
  repo: PublicOrganizerRepository,
): Promise<PublicOrganizerDTO | null> {
  const organizer = await repo.findApprovedById(cleanId);
  if (!organizer) return null;

  const safePage = Number.isInteger(page) && page >= 1 ? page : 1;
  const safePageSize = Number.isInteger(pageSize)
    ? Math.min(PUBLIC_ORGANIZER_PROGRAMS_MAX_PAGE_SIZE, Math.max(1, pageSize))
    : PUBLIC_ORGANIZER_PROGRAMS_PAGE_SIZE;

  const [programRows, programStats, publishedReportCount] = await Promise.all([
    repo.findPublicPrograms(organizer.id, {
      skip: (safePage - 1) * safePageSize,
      take: safePageSize,
    }),
    repo.aggregatePublicProgramStats(organizer.id),
    repo.countPublishedReports(organizer.id),
  ]);

  const programs = programRows.map(mapProgramCard);
  const totalPages = Math.max(
    1,
    Math.ceil(programStats.programCount / safePageSize),
  );

  return {
    id: organizer.id,
    type: organizer.type,
    name: organizer.name,
    description: organizer.description,
    address: organizer.address,
    websiteUrl: sanitizeHttpUrl(organizer.websiteUrl),
    logoUrl: organizer.logoUrl,
    verifiedAt: organizer.verifiedAt,
    stats: {
      programCount: programStats.programCount,
      totalDonorCount: programStats.totalDonorCount,
      publishedReportCount,
    },
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      totalPages,
    },
    programs,
  };
}

const getCachedPublicOrganizerById = cache(
  (cleanId: string, page: number, pageSize: number) =>
    loadPublicOrganizerById(cleanId, page, pageSize, prismaRepo),
);

export interface GetPublicOrganizerOptions {
  page?: number;
  pageSize?: number;
  repo?: PublicOrganizerRepository;
}

export async function getPublicOrganizerById(
  id: string,
  options: GetPublicOrganizerOptions = {},
): Promise<PublicOrganizerDTO | null> {
  const cleanId = id.trim();
  if (!cleanId) return null;

  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? PUBLIC_ORGANIZER_PROGRAMS_PAGE_SIZE;
  const repo = options.repo ?? prismaRepo;

  if (repo === prismaRepo) {
    return getCachedPublicOrganizerById(cleanId, page, pageSize);
  }
  return loadPublicOrganizerById(cleanId, page, pageSize, repo);
}
