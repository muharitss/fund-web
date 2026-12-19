import "server-only";
import { ProgramStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  checkReferralClickDedup,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";
import { generateReferralCode } from "./generate-referral-code";

export interface ReferralLookupRecord {
  id: string;
  code: string;
  programId: string;
  programSlug: string;
  programStatus: ProgramStatus;
  fundraiserId: string;
  fundraiserUserId: string;
  fundraiserActive: boolean;
}

export interface ReferralTrackingRepository {
  findFundraiserProfileByUserId(userId: string): Promise<{
    id: string;
    referralCode: string;
    isActive: boolean;
  } | null>;
  findProgramForReferral(programId: string): Promise<{
    id: string;
    slug: string;
    status: ProgramStatus;
  } | null>;
  findProgramReferral(
    fundraiserId: string,
    programId: string,
  ): Promise<{ id: string; code: string } | null>;
  referralCodeExists(code: string): Promise<boolean>;
  createProgramReferral(input: {
    fundraiserId: string;
    programId: string;
    code: string;
  }): Promise<{ id: string; code: string }>;
  findByCode(code: string): Promise<ReferralLookupRecord | null>;
  incrementClickCount(referralId: string): Promise<void>;
}

const prismaRepo: ReferralTrackingRepository = {
  findFundraiserProfileByUserId: async (userId) => {
    const row = await prisma.fundraiserProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        referralCode: true,
        isActive: true,
        user: { select: { isActive: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      referralCode: row.referralCode,
      isActive: row.isActive && row.user.isActive,
    };
  },
  findProgramForReferral: (programId) =>
    prisma.program.findUnique({
      where: { id: programId },
      select: { id: true, slug: true, status: true },
    }),
  findProgramReferral: (fundraiserId, programId) =>
    prisma.fundraiserReferral.findUnique({
      where: {
        fundraiserId_programId: { fundraiserId, programId },
      },
      select: { id: true, code: true },
    }),
  referralCodeExists: async (code) => {
    const found = await prisma.fundraiserReferral.findUnique({
      where: { code },
      select: { id: true },
    });
    return Boolean(found);
  },
  createProgramReferral: (input) =>
    prisma.fundraiserReferral.create({
      data: {
        fundraiserId: input.fundraiserId,
        programId: input.programId,
        code: input.code,
      },
      select: { id: true, code: true },
    }),
  findByCode: async (code) => {
    const row = await prisma.fundraiserReferral.findUnique({
      where: { code },
      select: {
        id: true,
        code: true,
        programId: true,
        fundraiserId: true,
        program: { select: { slug: true, status: true } },
        fundraiser: {
          select: {
            userId: true,
            isActive: true,
            user: { select: { isActive: true } },
          },
        },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      code: row.code,
      programId: row.programId,
      programSlug: row.program.slug,
      programStatus: row.program.status,
      fundraiserId: row.fundraiserId,
      fundraiserUserId: row.fundraiser.userId,
      fundraiserActive: row.fundraiser.isActive && row.fundraiser.user.isActive,
    };
  },
  incrementClickCount: (referralId) =>
    prisma.fundraiserReferral
      .update({
        where: { id: referralId },
        data: { clickCount: { increment: 1 } },
      })
      .then(() => undefined),
};

export type CreateProgramReferralResult =
  | { ok: true; referralId: string; code: string; programSlug: string }
  | { ok: false; statusCode: 400 | 403 | 404; message: string };

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export async function getOrCreateProgramReferral(
  userId: string,
  programId: string,
  deps: { repo?: ReferralTrackingRepository } = {},
): Promise<CreateProgramReferralResult> {
  const repo = deps.repo ?? prismaRepo;
  const profile = await repo.findFundraiserProfileByUserId(userId);
  if (!profile || !profile.isActive) {
    return {
      ok: false,
      statusCode: 403,
      message: "Akun Anda belum aktif sebagai fundraiser.",
    };
  }

  const program = await repo.findProgramForReferral(programId);
  if (!program) {
    return { ok: false, statusCode: 404, message: "Program tidak ditemukan." };
  }
  if (program.status !== ProgramStatus.ACTIVE) {
    return {
      ok: false,
      statusCode: 400,
      message: "Tautan referral hanya dapat dibuat untuk program yang sedang aktif.",
    };
  }

  const existing = await repo.findProgramReferral(profile.id, program.id);
  if (existing) {
    return {
      ok: true,
      referralId: existing.id,
      code: existing.code,
      programSlug: program.slug,
    };
  }

  for (let createAttempt = 0; createAttempt < 3; createAttempt += 1) {
    let code = `${profile.referralCode}-${generateReferralCode(4)}`;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      if (!(await repo.referralCodeExists(code))) break;
      code = `${profile.referralCode}-${generateReferralCode(4)}`;
    }

    try {
      const created = await repo.createProgramReferral({
        fundraiserId: profile.id,
        programId: program.id,
        code,
      });

      return {
        ok: true,
        referralId: created.id,
        code: created.code,
        programSlug: program.slug,
      };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await repo.findProgramReferral(profile.id, program.id);
      if (raced) {
        return {
          ok: true,
          referralId: raced.id,
          code: raced.code,
          programSlug: program.slug,
        };
      }
      if (createAttempt === 2) throw error;
    }
  }

  throw new Error("Gagal membuat tautan referral program.");
}

export async function trackReferralClick(
  rawCode: string,
  programSlug: string,
  existingCookieRef?: string | null,
  deps: {
    repo?: ReferralTrackingRepository;
    clientIp?: string | null;
    rateLimitStore?: AnyRateLimitStore;
  } = {},
): Promise<{ valid: boolean; code?: string; counted: boolean }> {
  const normalizedCode = rawCode.trim().toUpperCase();
  if (!normalizedCode || !programSlug.trim()) {
    return { valid: false, counted: false };
  }

  const repo = deps.repo ?? prismaRepo;
  const referral = await repo.findByCode(normalizedCode);
  if (
    !referral ||
    !referral.fundraiserActive ||
    referral.programStatus !== ProgramStatus.ACTIVE ||
    referral.programSlug !== programSlug.trim()
  ) {
    return { valid: false, counted: false };
  }

  let alreadyTracked =
    existingCookieRef?.trim().toUpperCase() === referral.code;
  if (!alreadyTracked && deps.clientIp?.trim()) {
    const dedup = await checkReferralClickDedup(
      deps.clientIp,
      referral.code,
      deps.rateLimitStore,
    );
    alreadyTracked = !dedup.allowed;
  }
  if (!alreadyTracked) {
    await repo.incrementClickCount(referral.id);
  }

  return { valid: true, code: referral.code, counted: !alreadyTracked };
}

const VERIFIED_REF_CODE_PATTERN = /^[A-Z0-9_-]{4,40}$/;

export async function findVerifiedProgramReferral(
  rawCode: string,
  programId: string,
): Promise<{ code: string; displayName: string } | null> {
  const code = rawCode.trim().toUpperCase();
  if (!VERIFIED_REF_CODE_PATTERN.test(code) || !programId) {
    return null;
  }

  const row = await prisma.fundraiserReferral.findUnique({
    where: { code },
    select: {
      code: true,
      programId: true,
      fundraiser: {
        select: {
          displayName: true,
          isActive: true,
          user: { select: { isActive: true } },
        },
      },
    },
  });

  if (
    !row ||
    row.programId !== programId ||
    !row.fundraiser.isActive ||
    !row.fundraiser.user.isActive
  ) {
    return null;
  }

  return {
    code: row.code,
    displayName: row.fundraiser.displayName,
  };
}
