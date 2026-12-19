import "server-only";
import {
  AuditActorType,
  DonationStatus,
  NotificationCategory,
  Prisma,
  ProgramStatus,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { createNotification } from "@/features/notifications/services/notifications";
import { isActiveVerifiedOrganizer } from "@/features/organizers/services/organizer-profile";
import { PUBLIC_PROGRAM_STATUSES } from "@/features/programs/services/types";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { formatMoneyCents, toMoneyCents } from "@/lib/utils/money";
import {
  moderatePersonalCampaignSchema,
  personalCampaignSchema,
} from "@/lib/validations/fundraiser";

export interface PersonalCampaignRepository {
  findOwnedReferral(
    referralId: string,
    userId: string,
  ): Promise<{
    id: string;
    code: string;
    programSlug: string;
    fundraiserActive: boolean;
    isPublished: boolean;
    moderatedNote: string | null;
  } | null>;
  updatePersonalCampaignInTx(input: {
    referralId: string;
    userId: string;
    customTitle: string | null;
    personalStory: string | null;
    personalTarget: string | null;
    isPublished: boolean;
    ip?: string | null;
  }): Promise<void>;
  findReferralForModeration(referralId: string): Promise<{
    id: string;
    code: string;
    programSlug: string;
    fundraiserUserId: string;
    isPublished: boolean;
  } | null>;
  moderateInTx(input: {
    referralId: string;
    fundraiserUserId: string;
    prevPublished: boolean;
    isPublished: boolean;
    moderatedNote: string | null;
    actorId: string;
    ip?: string | null;
  }): Promise<void>;
  findPublicCampaign(
    programSlug: string,
    code: string,
  ): Promise<{
    referralId: string;
    code: string;
    customTitle: string | null;
    personalStory: string | null;
    personalTarget: string | null;
    isPublished: boolean;
    fundraiserDisplayName: string;
    fundraiserActive: boolean;
    program: {
      id: string;
      slug: string;
      title: string;
      summary: string;
      coverImageUrl: string;
      targetAmount: string;
      collectedAmount: string;
      status: ProgramStatus;
      endDate: Date | null;
      categoryName: string;
      organizerName: string | null;
    };
    paidAmount: string;
    paidCount: number;
  } | null>;
}

const prismaRepo: PersonalCampaignRepository = {
  async findOwnedReferral(referralId, userId) {
    const row = await prisma.fundraiserReferral.findUnique({
      where: { id: referralId },
      select: {
        id: true,
        code: true,
        isPublished: true,
        moderatedNote: true,
        program: { select: { slug: true } },
        fundraiser: {
          select: {
            userId: true,
            isActive: true,
            user: { select: { isActive: true } },
          },
        },
      },
    });
    if (!row || row.fundraiser.userId !== userId) return null;
    return {
      id: row.id,
      code: row.code,
      programSlug: row.program.slug,
      fundraiserActive: row.fundraiser.isActive && row.fundraiser.user.isActive,
      isPublished: row.isPublished,
      moderatedNote: row.moderatedNote,
    };
  },
  updatePersonalCampaignInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.fundraiserReferral.update({
        where: { id: input.referralId },
        data: {
          customTitle: input.customTitle,
          personalStory: input.personalStory,
          personalTarget: input.personalTarget,
          isPublished: input.isPublished,
        },
      });
      await writeAuditLog(tx, {
        actorId: input.userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.FUNDRAISER_CAMPAIGN_UPDATED,
        entityType: "FundraiserReferral",
        entityId: input.referralId,
        after: {
          customTitle: input.customTitle,
          personalTarget: input.personalTarget,
          isPublished: input.isPublished,
        },
        ip: input.ip ?? null,
      });
    }),
  async findReferralForModeration(referralId) {
    const row = await prisma.fundraiserReferral.findUnique({
      where: { id: referralId },
      select: {
        id: true,
        code: true,
        isPublished: true,
        program: { select: { slug: true } },
        fundraiser: { select: { userId: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      code: row.code,
      programSlug: row.program.slug,
      fundraiserUserId: row.fundraiser.userId,
      isPublished: row.isPublished,
    };
  },
  moderateInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.fundraiserReferral.update({
        where: { id: input.referralId },
        data: {
          isPublished: input.isPublished,
          moderatedNote: input.moderatedNote,
        },
      });
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.FUNDRAISER_CAMPAIGN_MODERATED,
        entityType: "FundraiserReferral",
        entityId: input.referralId,
        before: { isPublished: input.prevPublished },
        after: {
          isPublished: input.isPublished,
          moderatedNote: input.moderatedNote,
        },
        ip: input.ip ?? null,
      });
      if (!input.isPublished) {
        await createNotification(tx, {
          userId: input.fundraiserUserId,
          type: "FUNDRAISER_CAMPAIGN_DISABLED",
          category: NotificationCategory.SYSTEM,
          title: "Kampanye Personal Dinonaktifkan Admin",
          body: input.moderatedNote
            ? `Konten kampanye personal Anda dinonaktifkan sementara: ${input.moderatedNote}`
            : "Konten kampanye personal Anda dinonaktifkan oleh admin.",
          actionUrl: "/akun/fundraiser",
        });
      }
    }),
  async findPublicCampaign(programSlug, code) {
    const row = await prisma.fundraiserReferral.findUnique({
      where: { code },
      select: {
        id: true,
        code: true,
        customTitle: true,
        personalStory: true,
        personalTarget: true,
        isPublished: true,
        fundraiser: {
          select: {
            displayName: true,
            isActive: true,
            user: { select: { isActive: true } },
          },
        },
        program: {
          select: {
            id: true,
            slug: true,
            title: true,
            summary: true,
            coverImageUrl: true,
            targetAmount: true,
            collectedAmount: true,
            status: true,
            endDate: true,
            category: { select: { name: true } },
            organizer: {
              select: {
                name: true,
                verificationStatus: true,
                user: { select: { isActive: true, role: true } },
              },
            },
          },
        },
      },
    });
    if (!row || row.program.slug !== programSlug) return null;
    const fundraiserActive = row.fundraiser.isActive && row.fundraiser.user.isActive;
    const isPubliclyVisible =
      row.isPublished &&
      fundraiserActive &&
      PUBLIC_PROGRAM_STATUSES.includes(row.program.status);
    const agg = isPubliclyVisible
      ? await prisma.donation.aggregate({
          where: {
            status: DonationStatus.PAID,
            fundraiserAttribution: { is: { referralId: row.id } },
          },
          _sum: { amount: true },
          _count: { _all: true },
        })
      : null;
    return {
      referralId: row.id,
      code: row.code,
      customTitle: row.customTitle,
      personalStory: row.personalStory,
      personalTarget: row.personalTarget?.toString() ?? null,
      isPublished: row.isPublished,
      fundraiserDisplayName: row.fundraiser.displayName,
      fundraiserActive,
      program: {
        id: row.program.id,
        slug: row.program.slug,
        title: row.program.title,
        summary: row.program.summary,
        coverImageUrl: row.program.coverImageUrl,
        targetAmount: row.program.targetAmount.toString(),
        collectedAmount: row.program.collectedAmount.toString(),
        status: row.program.status,
        endDate: row.program.endDate,
        categoryName: row.program.category.name,
        organizerName: isActiveVerifiedOrganizer(row.program.organizer)
          ? row.program.organizer!.name
          : null,
      },
      paidAmount: agg?._sum.amount?.toString() ?? "0",
      paidCount: agg?._count._all ?? 0,
    };
  },
};

export async function updatePersonalCampaign(
  userId: string,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: PersonalCampaignRepository } = {},
): Promise<
  | { ok: true; programSlug: string; code: string }
  | { ok: false; statusCode: 400 | 403; message: string }
> {
  const parsed = personalCampaignSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data kampanye personal tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const referral = await repo.findOwnedReferral(parsed.data.referralId, userId);
  if (!referral || !referral.fundraiserActive) {
    return {
      ok: false,
      statusCode: 403,
      message: "Anda tidak memiliki akses untuk mengubah kampanye personal ini.",
    };
  }

  if (parsed.data.isPublished && !referral.isPublished && referral.moderatedNote !== null) {
    return {
      ok: false,
      statusCode: 403,
      message: "Kampanye personal sedang dinonaktifkan admin dan tidak dapat ditayangkan kembali.",
    };
  }

  await repo.updatePersonalCampaignInTx({
    referralId: referral.id,
    userId,
    customTitle: parsed.data.customTitle,
    personalStory: parsed.data.personalStory,
    personalTarget: parsed.data.personalTarget,
    isPublished: parsed.data.isPublished,
    ip: options.ip,
  });

  return { ok: true, programSlug: referral.programSlug, code: referral.code };
}

export async function moderatePersonalCampaign(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: PersonalCampaignRepository } = {},
): Promise<
  | { ok: true; programSlug: string; code: string }
  | { ok: false; statusCode: 400 | 403 | 404; message: string }
> {
  if (!hasAdminPermission(actor, "VERIFIER_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang dapat memoderasi kampanye personal.",
    };
  }

  const parsed = moderatePersonalCampaignSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data moderasi tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const target = await repo.findReferralForModeration(parsed.data.referralId);
  if (!target) {
    return { ok: false, statusCode: 404, message: "Kampanye personal tidak ditemukan." };
  }

  await repo.moderateInTx({
    referralId: target.id,
    fundraiserUserId: target.fundraiserUserId,
    prevPublished: target.isPublished,
    isPublished: parsed.data.isPublished,
    moderatedNote: parsed.data.moderatedNote,
    actorId: actor.id,
    ip: options.ip,
  });

  return { ok: true, programSlug: target.programSlug, code: target.code };
}

export interface PublicPersonalCampaignDTO {
  referralId: string;
  code: string;
  customTitle: string | null;
  personalStory: string | null;
  personalTarget: string | null;
  fundraiserDisplayName: string;
  attributedPaidAmount: string;
  attributedDonorCount: number;
  program: {
    id: string;
    slug: string;
    title: string;
    summary: string;
    coverImageUrl: string;
    targetAmount: string;
    collectedAmount: string;
    status: ProgramStatus;
    endDate: Date | null;
    categoryName: string;
    organizerName: string | null;
  };
}

export async function getPublicPersonalCampaign(
  programSlug: string,
  rawCode: string,
  repo: PersonalCampaignRepository = prismaRepo,
): Promise<PublicPersonalCampaignDTO | null> {
  const code = rawCode.trim().toUpperCase();
  if (!code || !programSlug.trim()) return null;

  const found = await repo.findPublicCampaign(programSlug.trim(), code);
  if (
    !found ||
    !found.isPublished ||
    !found.fundraiserActive ||
    !PUBLIC_PROGRAM_STATUSES.includes(found.program.status)
  ) {
    return null;
  }

  return {
    referralId: found.referralId,
    code: found.code,
    customTitle: found.customTitle,
    personalStory: found.personalStory,
    personalTarget: found.personalTarget,
    fundraiserDisplayName: found.fundraiserDisplayName,
    attributedPaidAmount: formatMoneyCents(toMoneyCents(found.paidAmount)),
    attributedDonorCount: found.paidCount,
    program: found.program,
  };
}

export async function listAdminPersonalCampaigns(options: {
  q?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, options.pageSize ?? 20));
  const q = options.q?.trim();
  const where: Prisma.FundraiserReferralWhereInput = q
    ? {
        OR: [
          { code: { contains: q, mode: "insensitive" } },
          { customTitle: { contains: q, mode: "insensitive" } },
          { personalStory: { contains: q, mode: "insensitive" } },
          { fundraiser: { displayName: { contains: q, mode: "insensitive" } } },
          { fundraiser: { user: { email: { contains: q, mode: "insensitive" } } } },
          { program: { title: { contains: q, mode: "insensitive" } } },
          { program: { slug: { contains: q, mode: "insensitive" } } },
        ],
      }
    : {};

  const [total, rows] = await Promise.all([
    prisma.fundraiserReferral.count({ where }),
    prisma.fundraiserReferral.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        code: true,
        customTitle: true,
        personalStory: true,
        personalTarget: true,
        isPublished: true,
        moderatedNote: true,
        clickCount: true,
        fundraiser: { select: { displayName: true, user: { select: { email: true } } } },
        program: { select: { title: true, slug: true } },
      },
    }),
  ]);

  return {
    items: rows.map((row) => ({
      ...row,
      personalTarget: row.personalTarget?.toString() ?? null,
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
