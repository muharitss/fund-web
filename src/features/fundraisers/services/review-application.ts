import "server-only";
import {
  AuditActorType,
  FundraiserApplicationStatus,
  Prisma,
  Role,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { createNotification } from "@/features/notifications/services/notifications";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { rejectFundraiserSchema } from "@/lib/validations/fundraiser";
import { generateUniqueReferralCode } from "./generate-referral-code";

export interface FundraiserApplicationListItem {
  id: string;
  userId: string;
  motivation: string;
  socialMediaUrl: string | null;
  status: FundraiserApplicationStatus;
  rejectionReason: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
  userName: string | null;
  userEmail: string;
  userRole: Role;
}

export interface FundraiserApplicationListResult {
  items: FundraiserApplicationListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ReviewFundraiserRepository {
  findApplicationById(id: string): Promise<{
    id: string;
    userId: string;
    status: FundraiserApplicationStatus;
    userName: string | null;
    userEmail: string;
    userRole: Role;
    hasProfile: boolean;
  } | null>;
  referralCodeExists(code: string): Promise<boolean>;
  approveInTx(input: {
    applicationId: string;
    userId: string;
    displayName: string;
    referralCode: string;
    prevRole: Role;
    nextRole: Role;
    createProfile: boolean;
    actorId: string;
    reviewedAt: Date;
    ip?: string | null;
  }): Promise<boolean>;
  rejectInTx(input: {
    applicationId: string;
    userId: string;
    reason: string;
    actorId: string;
    reviewedAt: Date;
    ip?: string | null;
  }): Promise<boolean>;
}

const prismaRepo: ReviewFundraiserRepository = {
  findApplicationById: async (id) => {
    const app = await prisma.fundraiserApplication.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        status: true,
        user: {
          select: {
            name: true,
            email: true,
            role: true,
            fundraiserProfile: { select: { id: true } },
          },
        },
      },
    });
    if (!app) return null;
    return {
      id: app.id,
      userId: app.userId,
      status: app.status,
      userName: app.user.name,
      userEmail: app.user.email,
      userRole: app.user.role,
      hasProfile: Boolean(app.user.fundraiserProfile),
    };
  },
  referralCodeExists: async (code) => {
    const found = await prisma.fundraiserProfile.findUnique({
      where: { referralCode: code },
      select: { id: true },
    });
    return Boolean(found);
  },
  approveInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const updated = await tx.fundraiserApplication.updateMany({
        where: {
          id: input.applicationId,
          status: FundraiserApplicationStatus.PENDING,
        },
        data: {
          status: FundraiserApplicationStatus.APPROVED,
          reviewedById: input.actorId,
          reviewedAt: input.reviewedAt,
          rejectionReason: null,
        },
      });
      if (updated.count !== 1) return false;

      if (input.createProfile) {
        const existingProfile = await tx.fundraiserProfile.findUnique({
          where: { userId: input.userId },
          select: { id: true },
        });
        if (!existingProfile) {
          await tx.fundraiserProfile.create({
            data: {
              userId: input.userId,
              displayName: input.displayName,
              referralCode: input.referralCode,
              isActive: true,
            },
          });
        }
      }

      if (input.prevRole !== input.nextRole) {
        await tx.user.update({
          where: { id: input.userId },
          data: { role: input.nextRole },
        });
      }

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.FUNDRAISER_APPROVED,
        entityType: "FundraiserApplication",
        entityId: input.applicationId,
        before: {
          status: FundraiserApplicationStatus.PENDING,
          userRole: input.prevRole,
        },
        after: {
          status: FundraiserApplicationStatus.APPROVED,
          userRole: input.nextRole,
          referralCode: input.referralCode,
        },
        ip: input.ip ?? null,
      });

      await createNotification(tx, {
        userId: input.userId,
        type: "FUNDRAISER_APPROVED",
        title: "Pengajuan Fundraiser Disetujui",
        body: "Selamat, Anda kini aktif sebagai relawan fundraiser. Buat dan bagikan tautan referral program di halaman Fundraiser.",
        actionUrl: "/akun/fundraiser",
      });

      return true;
    }),
  rejectInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const updated = await tx.fundraiserApplication.updateMany({
        where: {
          id: input.applicationId,
          status: FundraiserApplicationStatus.PENDING,
        },
        data: {
          status: FundraiserApplicationStatus.REJECTED,
          rejectionReason: input.reason,
          reviewedById: input.actorId,
          reviewedAt: input.reviewedAt,
        },
      });
      if (updated.count !== 1) return false;

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.FUNDRAISER_REJECTED,
        entityType: "FundraiserApplication",
        entityId: input.applicationId,
        before: { status: FundraiserApplicationStatus.PENDING },
        after: {
          status: FundraiserApplicationStatus.REJECTED,
          rejectionReason: input.reason,
        },
        ip: input.ip ?? null,
      });

      await createNotification(tx, {
        userId: input.userId,
        type: "FUNDRAISER_REJECTED",
        title: "Pengajuan Fundraiser Ditolak",
        body: `Catatan admin: ${input.reason}`,
        actionUrl: "/akun/fundraiser",
      });

      return true;
    }),
};

export async function listFundraiserApplications(options: {
  status?: FundraiserApplicationStatus;
  q?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<FundraiserApplicationListResult> {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, options.pageSize ?? 20));
  const q = options.q?.trim();
  const where: Prisma.FundraiserApplicationWhereInput = {
    ...(options.status ? { status: options.status } : {}),
    ...(q
      ? {
          OR: [
            { motivation: { contains: q, mode: "insensitive" } },
            { user: { name: { contains: q, mode: "insensitive" } } },
            { user: { email: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.fundraiserApplication.count({ where }),
    prisma.fundraiserApplication.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        userId: true,
        motivation: true,
        socialMediaUrl: true,
        status: true,
        rejectionReason: true,
        createdAt: true,
        reviewedAt: true,
        user: { select: { name: true, email: true, role: true } },
      },
    }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      motivation: row.motivation,
      socialMediaUrl: row.socialMediaUrl,
      status: row.status,
      rejectionReason: row.rejectionReason,
      createdAt: row.createdAt,
      reviewedAt: row.reviewedAt,
      userName: row.user.name,
      userEmail: row.user.email,
      userRole: row.user.role,
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export type ReviewFundraiserResult =
  | { ok: true }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string };

export async function approveFundraiserApplication(
  actor: CurrentUser | null,
  applicationId: string,
  context: { ip?: string | null } = {},
  deps: { repo?: ReviewFundraiserRepository; now?: () => Date } = {},
): Promise<ReviewFundraiserResult> {
  if (!hasAdminPermission(actor, "VERIFIER_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang dapat menyetujui pengajuan fundraiser.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const app = await repo.findApplicationById(applicationId);
  if (!app) {
    return { ok: false, statusCode: 404, message: "Pengajuan tidak ditemukan." };
  }

  if (app.status !== FundraiserApplicationStatus.PENDING) {
    return {
      ok: false,
      statusCode: 409,
      message: "Hanya pengajuan berstatus Menunggu Review yang dapat disetujui.",
    };
  }

  const referralCode = await generateUniqueReferralCode((code) =>
    repo.referralCodeExists(code),
  );
  // Jangan turunkan role ORGANIZER atau ADMIN; hanya USER yang naik menjadi FUNDRAISER.
  const nextRole =
    app.userRole === Role.USER ? Role.FUNDRAISER : app.userRole;
  const displayName =
    app.userName?.trim() || app.userEmail.split("@")[0] || "Relawan Kebaikan";

  const approved = await repo.approveInTx({
    applicationId: app.id,
    userId: app.userId,
    displayName,
    referralCode,
    prevRole: app.userRole,
    nextRole,
    createProfile: !app.hasProfile,
    actorId: actor.id,
    reviewedAt: (deps.now ?? (() => new Date()))(),
    ip: context.ip,
  });
  if (!approved) {
    return {
      ok: false,
      statusCode: 409,
      message: "Hanya pengajuan berstatus Menunggu Review yang dapat disetujui.",
    };
  }

  return { ok: true };
}

export async function rejectFundraiserApplication(
  actor: CurrentUser | null,
  applicationId: string,
  rawReason: unknown,
  context: { ip?: string | null } = {},
  deps: { repo?: ReviewFundraiserRepository; now?: () => Date } = {},
): Promise<ReviewFundraiserResult> {
  if (!hasAdminPermission(actor, "VERIFIER_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang dapat menolak pengajuan fundraiser.",
    };
  }

  const parsed = rejectFundraiserSchema.safeParse({ rejectionReason: rawReason });
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message:
        parsed.error.issues[0]?.message ?? "Alasan penolakan minimal 10 karakter.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const app = await repo.findApplicationById(applicationId);
  if (!app) {
    return { ok: false, statusCode: 404, message: "Pengajuan tidak ditemukan." };
  }

  if (app.status !== FundraiserApplicationStatus.PENDING) {
    return {
      ok: false,
      statusCode: 409,
      message: "Pengajuan sudah pernah ditinjau sebelumnya.",
    };
  }

  const rejected = await repo.rejectInTx({
    applicationId: app.id,
    userId: app.userId,
    reason: parsed.data.rejectionReason,
    actorId: actor.id,
    reviewedAt: (deps.now ?? (() => new Date()))(),
    ip: context.ip,
  });
  if (!rejected) {
    return {
      ok: false,
      statusCode: 409,
      message: "Pengajuan sudah pernah ditinjau sebelumnya.",
    };
  }

  return { ok: true };
}
