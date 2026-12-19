import "server-only";
import { ProgramStatus } from "@prisma/client";
import { calculateProgramProgress } from "@/features/programs/utils/program-metrics";
import { prisma } from "@/lib/db/prisma";
import { formatRupiah } from "@/lib/utils/format";
import { sanitizePlainText } from "@/lib/validations/fundraiser";

export type OgCardFormat = "og" | "story" | "square";

export const OG_CARD_DIMENSIONS: Record<
  OgCardFormat,
  { width: number; height: number }
> = {
  og: { width: 1200, height: 630 },
  story: { width: 720, height: 1280 },
  square: { width: 900, height: 900 },
};

export function resolveOgCardFormat(raw?: string | null): OgCardFormat {
  if (raw === "story" || raw === "square") return raw;
  return "og";
}

export function sanitizeOgText(raw: string, maxLen: number): string {
  const clean = sanitizePlainText(raw).replace(/\s+/g, " ");
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

export interface OgProgramCardData {
  slug: string;
  title: string;
  categoryName: string;
  collectedLabel: string;
  targetLabel: string;
  percentage: number;
  donorCount: number;
  isCompleted: boolean;
  fundraiserName: string | null;
}

export interface OgProgramCardRepository {
  findProgramForOg(slug: string): Promise<{
    id: string;
    slug: string;
    title: string;
    status: ProgramStatus;
    collectedAmount: string;
    targetAmount: string;
    donorCount: number;
    categoryName: string;
  } | null>;
  findReferralForOg(
    code: string,
    programId: string,
  ): Promise<{
    displayName: string;
    customTitle: string | null;
    isActive: boolean;
    isPublished: boolean;
  } | null>;
}

const prismaRepo: OgProgramCardRepository = {
  async findProgramForOg(slug) {
    const row = await prisma.program.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        title: true,
        status: true,
        collectedAmount: true,
        targetAmount: true,
        donorCount: true,
        category: { select: { name: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      status: row.status,
      collectedAmount: row.collectedAmount.toString(),
      targetAmount: row.targetAmount.toString(),
      donorCount: row.donorCount,
      categoryName: row.category.name,
    };
  },
  async findReferralForOg(code, programId) {
    const row = await prisma.fundraiserReferral.findUnique({
      where: { code },
      select: {
        programId: true,
        customTitle: true,
        isPublished: true,
        fundraiser: {
          select: {
            displayName: true,
            isActive: true,
            user: { select: { isActive: true } },
          },
        },
      },
    });
    if (!row || row.programId !== programId) return null;
    return {
      displayName: row.fundraiser.displayName,
      customTitle: row.customTitle,
      isActive: row.fundraiser.isActive && row.fundraiser.user.isActive,
      isPublished: row.isPublished,
    };
  },
};

export async function getOgProgramCardData(
  slug: string,
  rawRef?: string | null,
  repo: OgProgramCardRepository = prismaRepo,
): Promise<OgProgramCardData | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug || cleanSlug.length > 160) return null;

  const program = await repo.findProgramForOg(cleanSlug);
  if (
    !program ||
    (program.status !== ProgramStatus.ACTIVE &&
      program.status !== ProgramStatus.COMPLETED)
  ) {
    return null;
  }

  let fundraiserName: string | null = null;
  let customTitle: string | null = null;
  const normalizedRef = rawRef?.trim().toUpperCase();
  if (normalizedRef && /^[A-Z0-9_-]{4,40}$/.test(normalizedRef)) {
    const ref = await repo.findReferralForOg(normalizedRef, program.id);
    if (ref && ref.isActive && ref.isPublished) {
      fundraiserName = sanitizeOgText(ref.displayName, 48);
      if (ref.customTitle) {
        customTitle = sanitizeOgText(ref.customTitle, 80);
      }
    }
  }

  const progress = calculateProgramProgress(
    program.collectedAmount,
    program.targetAmount,
  );

  return {
    slug: program.slug,
    title: sanitizeOgText(customTitle ?? program.title, 84),
    categoryName: sanitizeOgText(program.categoryName, 32),
    collectedLabel: formatRupiah(program.collectedAmount),
    targetLabel: formatRupiah(program.targetAmount),
    percentage: Math.min(100, Math.round(progress.percent)),
    donorCount: program.donorCount,
    isCompleted: program.status === ProgramStatus.COMPLETED,
    fundraiserName,
  };
}
