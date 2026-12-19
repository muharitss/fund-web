import "server-only";
import { cache } from "react";
import {
  DonationStatus,
  PrayerStatus,
  ProgramCategoryType,
  ProgramStatus,
  Role,
  type VerificationStatus,
} from "@prisma/client";
import { isActiveVerifiedOrganizer } from "@/features/organizers/services/organizer-profile";
import { prisma } from "@/lib/db/prisma";
import { sanitizeHtml } from "@/lib/utils/sanitize";
import { getPrayerAuthorName } from "@/features/programs/utils/program-metrics";
import { PUBLIC_PROGRAM_STATUSES } from "./types";

export interface ProgramDetailUpdateItem {
  id: string;
  title: string;
  contentHtml: string;
  imageUrl: string | null;
  imageUrls: string[];
  publishedAt: Date;
}

export interface ProgramDetailPrayerItem {
  id: string;
  authorName: string;
  message: string;
  amenCount: number;
  createdAt: Date;
}

export interface ProgramDetailDonorItem {
  id: string;
  donorName: string;
  amount: string;
  createdAt: Date;
}

export interface ProgramDetailDTO {
  id: string;
  slug: string;
  title: string;
  summary: string;
  descriptionHtml: string;
  coverImageUrl: string;
  targetAmount: string;
  collectedAmount: string;
  donorCount: number;
  status: ProgramStatus;
  startDate: Date;
  endDate: Date | null;
  publishedAt: Date | null;
  organizerId: string | null;
  organizerName: string | null;
  organizerApproved: boolean;
  category: {
    id: string;
    slug: string;
    name: string;
    type: ProgramCategoryType;
  };
  updates: ProgramDetailUpdateItem[];
  prayers: ProgramDetailPrayerItem[];
  donors: ProgramDetailDonorItem[];
}

export interface ProgramDetailRecordLike {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  coverImageUrl: string;
  targetAmount: { toString(): string };
  collectedAmount: { toString(): string };
  donorCount: number;
  status: ProgramStatus;
  startDate: Date;
  endDate: Date | null;
  publishedAt: Date | null;
  organizerId: string | null;
  organizer?: {
    name: string;
    verificationStatus?: VerificationStatus;
    user?: { isActive: boolean; role: Role } | null;
  } | null;
  category: {
    id: string;
    slug: string;
    name: string;
    type: ProgramCategoryType;
  };
  updates: Array<{
    id: string;
    title: string;
    content: string;
    imageUrl: string | null;
    imageUrls?: string[];
    publishedAt: Date;
  }>;
  prayers: Array<{
    id: string;
    displayName: string;
    isAnonymous: boolean;
    message: string;
    amenCount?: number;
    createdAt: Date;
  }>;
  donations?: Array<{
    id: string;
    donorName: string;
    isAnonymous: boolean;
    amount: { toString(): string };
    paidAt: Date | null;
    createdAt: Date;
  }>;
}

export interface ProgramDetailRepository {
  findPublicBySlug: (slug: string) => Promise<ProgramDetailRecordLike | null>;
}

const defaultRepo: ProgramDetailRepository = {
  findPublicBySlug: (slug) =>
    prisma.program.findFirst({
      where: {
        slug,
        status: { in: PUBLIC_PROGRAM_STATUSES },
      },
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        description: true,
        coverImageUrl: true,
        targetAmount: true,
        collectedAmount: true,
        donorCount: true,
        status: true,
        startDate: true,
        endDate: true,
        publishedAt: true,
        organizerId: true,
        organizer: {
          select: {
            name: true,
            verificationStatus: true,
            user: { select: { isActive: true, role: true } },
          },
        },
        category: {
          select: {
            id: true,
            slug: true,
            name: true,
            type: true,
          },
        },
        updates: {
          where: { isHidden: false },
          orderBy: { publishedAt: "desc" },
          select: {
            id: true,
            title: true,
            content: true,
            imageUrl: true,
            imageUrls: true,
            publishedAt: true,
          },
        },
        prayers: {
          where: {
            status: PrayerStatus.APPROVED,
            OR: [
              { donationId: null },
              { donation: { status: DonationStatus.PAID } },
            ],
          },
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            displayName: true,
            isAnonymous: true,
            message: true,
            amenCount: true,
            createdAt: true,
          },
        },
        donations: {
          where: { status: DonationStatus.PAID },
          orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
          take: 20,
          select: {
            id: true,
            donorName: true,
            isAnonymous: true,
            amount: true,
            paidAt: true,
            createdAt: true,
          },
        },
      },
    }),
};

async function loadProgramDetailBySlug(
  trimmedSlug: string,
  repo: ProgramDetailRepository,
): Promise<ProgramDetailDTO | null> {
  const program = await repo.findPublicBySlug(trimmedSlug);
  if (!program || !PUBLIC_PROGRAM_STATUSES.includes(program.status)) {
    return null;
  }

  return {
    id: program.id,
    slug: program.slug,
    title: program.title,
    summary: program.summary,
    descriptionHtml: sanitizeHtml(program.description),
    coverImageUrl: program.coverImageUrl,
    targetAmount: program.targetAmount.toString(),
    collectedAmount: program.collectedAmount.toString(),
    donorCount: program.donorCount,
    status: program.status,
    startDate: program.startDate,
    endDate: program.endDate,
    publishedAt: program.publishedAt,
    organizerId: program.organizerId,
    organizerName: program.organizer?.name ?? null,
    organizerApproved: isActiveVerifiedOrganizer(program.organizer),
    category: program.category,
    updates: program.updates.map((update) => {
      const mergedImages =
        update.imageUrls && update.imageUrls.length > 0
          ? update.imageUrls
          : update.imageUrl
            ? [update.imageUrl]
            : [];
      return {
        id: update.id,
        title: update.title,
        contentHtml: sanitizeHtml(update.content),
        imageUrl: mergedImages[0] ?? null,
        imageUrls: mergedImages,
        publishedAt: update.publishedAt,
      };
    }),
    prayers: program.prayers.map((prayer) => ({
      id: prayer.id,
      authorName: getPrayerAuthorName(prayer.displayName, prayer.isAnonymous),
      message: prayer.message,
      amenCount: prayer.amenCount ?? 0,
      createdAt: prayer.createdAt,
    })),
    donors: (program.donations ?? []).map((donation) => ({
      id: donation.id,
      donorName: getPrayerAuthorName(donation.donorName, donation.isAnonymous),
      amount: donation.amount.toString(),
      createdAt: donation.paidAt ?? donation.createdAt,
    })),
  };
}

const getCachedProgramDetailBySlug = cache((trimmedSlug: string) =>
  loadProgramDetailBySlug(trimmedSlug, defaultRepo),
);

export async function getProgramDetailBySlug(
  slug: string,
  repo: ProgramDetailRepository = defaultRepo,
): Promise<ProgramDetailDTO | null> {
  const trimmed = slug.trim();
  if (!trimmed) return null;

  if (repo === defaultRepo) {
    return getCachedProgramDetailBySlug(trimmed);
  }
  return loadProgramDetailBySlug(trimmed, repo);
}
