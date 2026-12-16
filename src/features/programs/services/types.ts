import { ProgramCategoryType, ProgramStatus } from "@prisma/client";

export const PUBLIC_PROGRAM_STATUSES: ProgramStatus[] = [
  ProgramStatus.ACTIVE,
  ProgramStatus.COMPLETED,
];

export interface PublicProgramCardItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  coverImageUrl: string;
  targetAmount: string;
  collectedAmount: string;
  donorCount: number;
  status: ProgramStatus;
  isUrgent: boolean;
  heroOrder: number | null;
  endDate: Date | null;
  publishedAt: Date | null;
  category: {
    id: string;
    slug: string;
    name: string;
    type: ProgramCategoryType;
  };
}

export interface ProgramRecordLike {
  id: string;
  slug: string;
  title: string;
  summary: string;
  coverImageUrl: string;
  targetAmount: { toString(): string };
  collectedAmount: { toString(): string };
  donorCount: number;
  status: ProgramStatus;
  isUrgent?: boolean;
  heroOrder?: number | null;
  endDate: Date | null;
  publishedAt: Date | null;
  category: {
    id: string;
    slug: string;
    name: string;
    type: ProgramCategoryType;
  };
}

export function mapProgramCard(item: ProgramRecordLike): PublicProgramCardItem {
  return {
    id: item.id,
    slug: item.slug,
    title: item.title,
    summary: item.summary,
    coverImageUrl: item.coverImageUrl,
    targetAmount: item.targetAmount.toString(),
    collectedAmount: item.collectedAmount.toString(),
    donorCount: item.donorCount,
    status: item.status,
    isUrgent: item.isUrgent ?? false,
    heroOrder: item.heroOrder ?? null,
    endDate: item.endDate,
    publishedAt: item.publishedAt,
    category: item.category,
  };
}

export const PUBLIC_PROGRAM_CARD_SELECT = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  coverImageUrl: true,
  targetAmount: true,
  collectedAmount: true,
  donorCount: true,
  status: true,
  isUrgent: true,
  heroOrder: true,
  endDate: true,
  publishedAt: true,
  category: {
    select: {
      id: true,
      slug: true,
      name: true,
      type: true,
    },
  },
} as const;
