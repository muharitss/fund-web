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
  findPublicPrograms(organizerId: string): Promise<ProgramRecordLike[]>;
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
  findPublicPrograms: (organizerId) =>
    prisma.program.findMany({
      where: {
        organizerId,
        status: { in: PUBLIC_PROGRAM_STATUSES },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      select: PUBLIC_PROGRAM_CARD_SELECT,
    }),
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
  repo: PublicOrganizerRepository,
): Promise<PublicOrganizerDTO | null> {
  const organizer = await repo.findApprovedById(cleanId);
  if (!organizer) return null;

  const [programRows, publishedReportCount] = await Promise.all([
    repo.findPublicPrograms(organizer.id),
    repo.countPublishedReports(organizer.id),
  ]);

  const programs = programRows.map(mapProgramCard);
  const totalDonorCount = programs.reduce((acc, p) => acc + p.donorCount, 0);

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
      programCount: programs.length,
      totalDonorCount,
      publishedReportCount,
    },
    programs,
  };
}

const getCachedPublicOrganizerById = cache((cleanId: string) =>
  loadPublicOrganizerById(cleanId, prismaRepo),
);

export async function getPublicOrganizerById(
  id: string,
  repo: PublicOrganizerRepository = prismaRepo,
): Promise<PublicOrganizerDTO | null> {
  const cleanId = id.trim();
  if (!cleanId) return null;

  if (repo === prismaRepo) {
    return getCachedPublicOrganizerById(cleanId);
  }
  return loadPublicOrganizerById(cleanId, repo);
}
