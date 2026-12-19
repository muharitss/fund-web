import "server-only";
import { AuditActorType, FundraiserApplicationStatus } from "@prisma/client";
import { FUNDRAISER_REAPPLY_COOLDOWN_DAYS } from "@/config/fundraiser";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { prisma } from "@/lib/db/prisma";
import { fundraiserApplicationSchema } from "@/lib/validations/fundraiser";

export interface FundraiserApplicationRecord {
  id: string;
  userId: string;
  motivation: string;
  socialMediaUrl: string | null;
  status: FundraiserApplicationStatus;
  rejectionReason: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
}

export type CreateApplicationInTxResult =
  | { ok: true; application: FundraiserApplicationRecord }
  | { ok: false; statusCode: 409 | 429; message: string };

export interface FundraiserApplyRepository {
  hasFundraiserProfile(userId: string): Promise<boolean>;
  findLatestApplication(userId: string): Promise<FundraiserApplicationRecord | null>;
  createApplicationInTx(input: {
    userId: string;
    motivation: string;
    socialMediaUrl: string | null;
    now: Date;
    ip?: string | null;
  }): Promise<CreateApplicationInTxResult>;
}

function checkApplicationEligibility(
  hasProfile: boolean,
  hasPending: boolean,
  latest: Pick<FundraiserApplicationRecord, "status" | "reviewedAt"> | null,
  now: Date,
): { ok: false; statusCode: 409 | 429; message: string } | null {
  if (hasProfile) {
    return {
      ok: false,
      statusCode: 409,
      message: "Profil fundraiser akun ini sudah terdaftar. Hubungi admin jika akses Anda sedang nonaktif.",
    };
  }

  if (hasPending || latest?.status === FundraiserApplicationStatus.PENDING) {
    return {
      ok: false,
      statusCode: 409,
      message: "Pengajuan fundraiser Anda sedang menunggu tinjauan admin.",
    };
  }

  if (latest?.status === FundraiserApplicationStatus.REJECTED && latest.reviewedAt) {
    const cooldownMs = FUNDRAISER_REAPPLY_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
    const eligibleAt = new Date(latest.reviewedAt.getTime() + cooldownMs);
    if (now.getTime() < eligibleAt.getTime()) {
      const remainingDays = Math.ceil(
        (eligibleAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000),
      );
      return {
        ok: false,
        statusCode: 429,
        message: `Anda dapat mengajukan kembali dalam ${remainingDays} hari setelah penolakan terakhir.`,
      };
    }
  }

  return null;
}

const prismaRepo: FundraiserApplyRepository = {
  hasFundraiserProfile: async (userId) => {
    const profile = await prisma.fundraiserProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    return Boolean(profile);
  },
  findLatestApplication: (userId) =>
    prisma.fundraiserApplication.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        userId: true,
        motivation: true,
        socialMediaUrl: true,
        status: true,
        rejectionReason: true,
        reviewedAt: true,
        createdAt: true,
      },
    }),
  createApplicationInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${input.userId} FOR UPDATE`;

      const [profile, pendingApp, latest] = await Promise.all([
        tx.fundraiserProfile.findUnique({
          where: { userId: input.userId },
          select: { id: true },
        }),
        tx.fundraiserApplication.findFirst({
          where: {
            userId: input.userId,
            status: FundraiserApplicationStatus.PENDING,
          },
          select: { id: true },
        }),
        tx.fundraiserApplication.findFirst({
          where: { userId: input.userId },
          orderBy: { createdAt: "desc" },
          select: { status: true, reviewedAt: true },
        }),
      ]);

      const blocked = checkApplicationEligibility(
        Boolean(profile),
        Boolean(pendingApp),
        latest,
        input.now,
      );
      if (blocked) return blocked;

      const app = await tx.fundraiserApplication.create({
        data: {
          userId: input.userId,
          motivation: input.motivation,
          socialMediaUrl: input.socialMediaUrl,
          status: FundraiserApplicationStatus.PENDING,
        },
        select: {
          id: true,
          userId: true,
          motivation: true,
          socialMediaUrl: true,
          status: true,
          rejectionReason: true,
          reviewedAt: true,
          createdAt: true,
        },
      });

      await writeAuditLog(tx, {
        actorId: input.userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.FUNDRAISER_APPLIED,
        entityType: "FundraiserApplication",
        entityId: app.id,
        after: { status: app.status },
        ip: input.ip ?? null,
      });

      return { ok: true, application: app };
    }),
};

export type ApplyFundraiserResult =
  | { ok: true; application: FundraiserApplicationRecord }
  | {
      ok: false;
      statusCode: 400 | 409 | 429;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export async function hasFundraiserProfile(userId: string): Promise<boolean> {
  return prismaRepo.hasFundraiserProfile(userId);
}

export async function getLatestFundraiserApplication(
  userId: string,
): Promise<FundraiserApplicationRecord | null> {
  return prismaRepo.findLatestApplication(userId);
}

export async function applyAsFundraiser(
  userId: string,
  rawInput: unknown,
  context: { ip?: string | null } = {},
  deps: { repo?: FundraiserApplyRepository; now?: () => Date } = {},
): Promise<ApplyFundraiserResult> {
  const repo = deps.repo ?? prismaRepo;
  const now = (deps.now ?? (() => new Date()))();

  const hasProfile = await repo.hasFundraiserProfile(userId);
  const latest = hasProfile ? null : await repo.findLatestApplication(userId);
  const blocked = checkApplicationEligibility(hasProfile, false, latest, now);
  if (blocked) return blocked;

  const parsed = fundraiserApplicationSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      statusCode: 400,
      message: "Data pengajuan fundraiser tidak valid.",
      fieldErrors,
    };
  }

  return repo.createApplicationInTx({
    userId,
    motivation: parsed.data.motivation,
    socialMediaUrl: parsed.data.socialMediaUrl ?? null,
    now,
    ip: context.ip,
  });
}
