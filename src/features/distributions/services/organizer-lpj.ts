import "server-only";
import {
  AuditActorType,
  DistributionReportStatus,
  FundType,
  NotificationCategory,
  OrganizerLPJStatus,
  ProgramCategoryType,
  Role,
  VerificationStatus,
  WithdrawalStatus,
} from "@prisma/client";
import { PROGRAM_UPDATE_IMAGE_MAX_BYTES } from "@/config/program";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import {
  dispatchProgramUpdateNotifications,
  type ProgramBroadcastInput,
} from "@/features/notifications/services/dispatch-program-update";
import { createNotification } from "@/features/notifications/services/notifications";
import { isVerifiedOrganizerUser } from "@/features/organizers/services/organizer-profile";
import { extractZodFieldErrors } from "@/features/programs/services/program-helpers";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { CLOUDINARY_FOLDERS } from "@/lib/cloudinary/folders";
import {
  deleteCloudinaryAsset,
  isCloudinaryConfigured,
  uploadImageToCloudinary,
  validateImageFile,
  type CloudinaryUploadResult,
} from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";
import { formatMoneyCents, toMoneyCents } from "@/lib/utils/money";
import {
  approveLpjSchema,
  MAX_LPJ_EVIDENCE_FILES,
  organizerLpjSchema,
  requestLpjRevisionSchema,
} from "@/lib/validations/organizer-lpj";

class LpjStatusConflictError extends Error {
  constructor() {
    super("LPJ sudah diproses oleh permintaan lain.");
  }
}

export interface LpjEvidenceFileInput {
  type: string;
  size: number;
  bytes: Uint8Array;
}

export interface OrganizerLpjWithdrawalRecord {
  id: string;
  programId: string;
  organizerId: string;
  amount: string;
  status: WithdrawalStatus;
  organizerUserId: string;
  organizerVerificationStatus: VerificationStatus;
  organizerOwnerActive?: boolean;
  organizerOwnerRole?: Role;
}

export interface OrganizerLpjRecord {
  id: string;
  withdrawalId: string;
  programId: string;
  organizerId: string;
  status: OrganizerLPJStatus;
  evidenceUrls: string[];
  evidencePublicIds: string[];
}

export interface OrganizerLpjRepository {
  findWithdrawalForLpj(
    withdrawalId: string,
  ): Promise<OrganizerLpjWithdrawalRecord | null>;
  findLpjById(lpjId: string): Promise<OrganizerLpjRecord | null>;
  getProgramLpjCeilingCents(
    programId: string,
    excludeLpjId?: string,
  ): Promise<{
    totalPaidWithdrawalsCents: bigint;
    usedOrPendingCents: bigint;
  }>;
  upsertLpjInTx(input: {
    lpjId?: string;
    withdrawalId: string;
    programId: string;
    organizerId: string;
    actorId: string;
    title: string;
    realizedAmount: string;
    distributedAt: Date;
    recipientDescription: string;
    activitySummary: string;
    evidenceUrls: string[];
    evidencePublicIds: string[];
    nextStatus: OrganizerLPJStatus;
    ip?: string | null;
  }): Promise<{ id: string }>;
  approveAndPublishInTx(input: {
    lpjId: string;
    actorId: string;
    now: Date;
    ip?: string | null;
  }): Promise<
    | {
        ok: true;
        distributionId: string;
        distributionReportId: string;
        programId: string;
        title: string;
      }
    | { ok: false; statusCode: 404 | 409; message: string }
  >;
  requestRevisionInTx(input: {
    lpjId: string;
    actorId: string;
    revisionNote: string;
    now: Date;
    ip?: string | null;
  }): Promise<
    | { ok: true }
    | { ok: false; statusCode: 404 | 409; message: string }
  >;
}

function parseStoredUrls(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
}

const prismaRepo: OrganizerLpjRepository = {
  async findWithdrawalForLpj(withdrawalId) {
    const row = await prisma.withdrawal.findUnique({
      where: { id: withdrawalId },
      select: {
        id: true,
        programId: true,
        organizerId: true,
        amount: true,
        status: true,
        organizer: {
          select: {
            userId: true,
            verificationStatus: true,
            user: { select: { isActive: true, role: true } },
          },
        },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      programId: row.programId,
      organizerId: row.organizerId,
      amount: row.amount.toString(),
      status: row.status,
      organizerUserId: row.organizer.userId,
      organizerVerificationStatus: row.organizer.verificationStatus,
      organizerOwnerActive: row.organizer.user.isActive,
      organizerOwnerRole: row.organizer.user.role,
    };
  },

  async findLpjById(lpjId) {
    const row = await prisma.organizerLPJSubmission.findUnique({
      where: { id: lpjId },
      select: {
        id: true,
        withdrawalId: true,
        programId: true,
        organizerId: true,
        status: true,
        evidenceUrls: true,
        evidencePublicIds: true,
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      withdrawalId: row.withdrawalId,
      programId: row.programId,
      organizerId: row.organizerId,
      status: row.status,
      evidenceUrls: parseStoredUrls(row.evidenceUrls),
      evidencePublicIds: row.evidencePublicIds,
    };
  },

  async getProgramLpjCeilingCents(programId, excludeLpjId) {
    const [paidAgg, distAgg, pendingLpjAgg] = await Promise.all([
      prisma.withdrawal.aggregate({
        where: { programId, status: WithdrawalStatus.PAID },
        _sum: { amount: true },
      }),
      prisma.distribution.aggregate({
        where: { programId },
        _sum: { amount: true },
      }),
      prisma.organizerLPJSubmission.aggregate({
        where: {
          programId,
          status: OrganizerLPJStatus.SUBMITTED,
          ...(excludeLpjId ? { id: { not: excludeLpjId } } : {}),
        },
        _sum: { realizedAmount: true },
      }),
    ]);

    const totalPaidWithdrawalsCents = toMoneyCents(paidAgg._sum.amount?.toString() ?? "0");
    const distCents = toMoneyCents(distAgg._sum.amount?.toString() ?? "0");
    const pendingCents = toMoneyCents(pendingLpjAgg._sum.realizedAmount?.toString() ?? "0");
    return {
      totalPaidWithdrawalsCents,
      usedOrPendingCents: distCents + pendingCents,
    };
  },

  upsertLpjInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const data = {
        withdrawalId: input.withdrawalId,
        programId: input.programId,
        organizerId: input.organizerId,
        submittedById: input.actorId,
        title: input.title,
        realizedAmount: input.realizedAmount,
        distributedAt: input.distributedAt,
        recipientDescription: input.recipientDescription,
        activitySummary: input.activitySummary,
        evidenceUrls: input.evidenceUrls,
        evidencePublicIds: input.evidencePublicIds,
        status: input.nextStatus,
        ...(input.nextStatus === OrganizerLPJStatus.SUBMITTED
          ? { revisionNote: null }
          : {}),
      };

      const saved = input.lpjId
        ? await tx.organizerLPJSubmission.update({
            where: { id: input.lpjId },
            data,
            select: { id: true },
          })
        : await tx.organizerLPJSubmission.create({
            data,
            select: { id: true },
          });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.USER,
        action:
          input.nextStatus === OrganizerLPJStatus.SUBMITTED
            ? AUDIT_ACTIONS.LPJ_SUBMITTED
            : AUDIT_ACTIONS.LPJ_SAVED,
        entityType: "OrganizerLPJSubmission",
        entityId: saved.id,
        after: {
          withdrawalId: input.withdrawalId,
          programId: input.programId,
          realizedAmount: input.realizedAmount,
          status: input.nextStatus,
          evidenceCount: input.evidenceUrls.length,
        },
        ip: input.ip ?? null,
      });

      return saved;
    }),

  approveAndPublishInTx: async (input) => {
    try {
      return await prisma.$transaction(async (tx) => {
        const lpjRef = await tx.organizerLPJSubmission.findUnique({
          where: { id: input.lpjId },
          select: { id: true, programId: true },
        });
        if (!lpjRef) {
          return { ok: false as const, statusCode: 404 as const, message: "Pengajuan LPJ tidak ditemukan." };
        }

        await tx.$queryRaw`SELECT id FROM "programs" WHERE id = ${lpjRef.programId} FOR UPDATE`;

        const lpj = await tx.organizerLPJSubmission.findUnique({
          where: { id: lpjRef.id },
          include: {
            withdrawal: { select: { id: true, status: true } },
            program: { select: { id: true, category: { select: { type: true } } } },
            organizer: { select: { userId: true } },
          },
        });
        if (!lpj) {
          return { ok: false as const, statusCode: 404 as const, message: "Pengajuan LPJ tidak ditemukan." };
        }
        if (lpj.status !== OrganizerLPJStatus.SUBMITTED) {
          return {
            ok: false as const,
            statusCode: 409 as const,
            message: "Hanya LPJ berstatus Menunggu Review yang dapat disetujui.",
          };
        }
        if (lpj.withdrawal.status !== WithdrawalStatus.PAID) {
          return {
            ok: false as const,
            statusCode: 409 as const,
            message: "Pencairan terkait belum berstatus PAID.",
          };
        }

        const [paidAgg, distAgg] = await Promise.all([
          tx.withdrawal.aggregate({
            where: { programId: lpj.programId, status: WithdrawalStatus.PAID },
            _sum: { amount: true },
          }),
          tx.distribution.aggregate({
            where: { programId: lpj.programId },
            _sum: { amount: true },
          }),
        ]);

        const totalPaidCents = toMoneyCents(paidAgg._sum.amount?.toString() ?? "0");
        const totalDistCents = toMoneyCents(distAgg._sum.amount?.toString() ?? "0");
        const realizedCents = toMoneyCents(lpj.realizedAmount.toString());

        if (totalDistCents + realizedCents > totalPaidCents) {
          const remaining = totalPaidCents > totalDistCents
            ? formatMoneyCents(totalPaidCents - totalDistCents)
            : "0";
          return {
            ok: false as const,
            statusCode: 409 as const,
            message: `Realisasi LPJ melebihi sisa dana pencairan PAID yang belum dilaporkan (sisa: Rp ${remaining}).`,
          };
        }

        const fundType =
          lpj.program.category.type === ProgramCategoryType.ZAKAT
            ? FundType.ZAKAT
            : FundType.DONATION;

        const distribution = await tx.distribution.create({
          data: {
            programId: lpj.programId,
            withdrawalId: lpj.withdrawalId,
            amount: lpj.realizedAmount,
            distributedAt: lpj.distributedAt,
            recipientDescription: lpj.recipientDescription,
            description: lpj.activitySummary,
            fundType,
            createdById: input.actorId,
          },
          select: { id: true },
        });

        const report = await tx.distributionReport.create({
          data: {
            programId: lpj.programId,
            title: lpj.title,
            summary: lpj.activitySummary,
            periodStart: lpj.distributedAt,
            periodEnd: lpj.distributedAt,
            totalDistributed: lpj.realizedAmount,
            status: DistributionReportStatus.PUBLISHED,
            publishedAt: input.now,
            attachmentUrls: parseStoredUrls(lpj.evidenceUrls),
            createdById: input.actorId,
            items: {
              create: [{ distributionId: distribution.id }],
            },
          },
          select: { id: true },
        });

        const claimed = await tx.organizerLPJSubmission.updateMany({
          where: { id: lpj.id, status: OrganizerLPJStatus.SUBMITTED },
          data: {
            status: OrganizerLPJStatus.APPROVED,
            revisionNote: null,
            reviewedById: input.actorId,
            reviewedAt: input.now,
            distributionId: distribution.id,
            distributionReportId: report.id,
          },
        });
        if (claimed.count !== 1) {
          throw new LpjStatusConflictError();
        }

        await writeAuditLog(tx, {
          actorId: input.actorId,
          actorType: AuditActorType.ADMIN,
          action: AUDIT_ACTIONS.LPJ_APPROVED_AND_PUBLISHED,
          entityType: "OrganizerLPJSubmission",
          entityId: lpj.id,
          before: { status: OrganizerLPJStatus.SUBMITTED },
          after: {
            status: OrganizerLPJStatus.APPROVED,
            distributionId: distribution.id,
            distributionReportId: report.id,
            realizedAmount: lpj.realizedAmount.toString(),
          },
          ip: input.ip ?? null,
        });

        await createNotification(tx, {
          userId: lpj.organizer.userId,
          type: "LPJ_APPROVED",
          category: NotificationCategory.PROGRAM_UPDATE,
          title: "LPJ Disetujui & Dipublikasikan",
          body: `Laporan "${lpj.title}" telah disetujui admin dan terbit sebagai laporan penyaluran publik.`,
          actionUrl: "/organizer/pencairan",
        });

        return {
          ok: true as const,
          distributionId: distribution.id,
          distributionReportId: report.id,
          programId: lpj.programId,
          title: lpj.title,
        };
      });
    } catch (error) {
      if (error instanceof LpjStatusConflictError) {
        return {
          ok: false as const,
          statusCode: 409 as const,
          message: "LPJ sudah diproses oleh permintaan lain.",
        };
      }
      throw error;
    }
  },

  requestRevisionInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const lpj = await tx.organizerLPJSubmission.findUnique({
        where: { id: input.lpjId },
        select: {
          id: true,
          title: true,
          status: true,
          organizer: { select: { userId: true } },
        },
      });
      if (!lpj) {
        return { ok: false as const, statusCode: 404 as const, message: "Pengajuan LPJ tidak ditemukan." };
      }
      if (lpj.status !== OrganizerLPJStatus.SUBMITTED) {
        return {
          ok: false as const,
          statusCode: 409 as const,
          message: "Hanya LPJ berstatus Menunggu Review yang dapat dikembalikan untuk revisi.",
        };
      }

      await tx.organizerLPJSubmission.update({
        where: { id: lpj.id },
        data: {
          status: OrganizerLPJStatus.REVISION_REQUIRED,
          revisionNote: input.revisionNote,
          reviewedById: input.actorId,
          reviewedAt: input.now,
        },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.LPJ_REVISION_REQUESTED,
        entityType: "OrganizerLPJSubmission",
        entityId: lpj.id,
        before: { status: OrganizerLPJStatus.SUBMITTED },
        after: {
          status: OrganizerLPJStatus.REVISION_REQUIRED,
          revisionNote: input.revisionNote,
        },
        ip: input.ip ?? null,
      });

      await createNotification(tx, {
        userId: lpj.organizer.userId,
        type: "LPJ_REVISION_REQUIRED",
        category: NotificationCategory.SYSTEM,
        title: "LPJ Perlu Perbaikan",
        body: `LPJ "${lpj.title}" dikembalikan admin: ${input.revisionNote}`,
        actionUrl: "/organizer/pencairan",
      });

      return { ok: true as const };
    }),
};

export async function saveOrSubmitOrganizerLpj(
  actor: CurrentUser | null,
  rawInput: unknown,
  evidenceFiles: LpjEvidenceFileInput[] = [],
  options: { ip?: string | null } = {},
  deps: {
    repo?: OrganizerLpjRepository;
    isStorageConfigured?: () => boolean;
    uploadImage?: (input: {
      bytes: Uint8Array;
      mimeType: string;
      folder: string;
    }) => Promise<CloudinaryUploadResult>;
    deleteAsset?: (publicId: string) => Promise<void>;
  } = {},
): Promise<
  | { ok: true; lpjId: string; status: OrganizerLPJStatus }
  | {
      ok: false;
      statusCode: 400 | 401 | 403 | 404 | 409 | 503;
      message: string;
      fieldErrors?: Record<string, string>;
    }
> {
  if (!actor) {
    return { ok: false, statusCode: 401, message: "Autentikasi diperlukan." };
  }

  const parsed = organizerLpjSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data LPJ tidak valid.",
      fieldErrors: extractZodFieldErrors(parsed.error),
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const withdrawal = await repo.findWithdrawalForLpj(parsed.data.withdrawalId);
  if (!withdrawal) {
    return { ok: false, statusCode: 404, message: "Data pencairan tidak ditemukan." };
  }

  if (
    withdrawal.organizerUserId !== actor.id ||
    !isVerifiedOrganizerUser(actor.role, withdrawal.organizerVerificationStatus) ||
    withdrawal.organizerOwnerActive === false ||
    (withdrawal.organizerOwnerRole !== undefined &&
      !isVerifiedOrganizerUser(
        withdrawal.organizerOwnerRole,
        withdrawal.organizerVerificationStatus,
      ))
  ) {
    return {
      ok: false,
      statusCode: 403,
      message: "Anda hanya dapat mengajukan LPJ untuk pencairan milik organizer Anda.",
    };
  }

  if (withdrawal.status !== WithdrawalStatus.PAID) {
    return {
      ok: false,
      statusCode: 409,
      message: "LPJ hanya dapat diajukan untuk pencairan yang sudah berstatus PAID.",
    };
  }

  let existingPublicIds: string[] = [];
  if (parsed.data.lpjId) {
    const existing = await repo.findLpjById(parsed.data.lpjId);
    if (!existing) {
      return { ok: false, statusCode: 404, message: "Draft LPJ tidak ditemukan." };
    }
    if (
      existing.organizerId !== withdrawal.organizerId ||
      existing.withdrawalId !== withdrawal.id
    ) {
      return { ok: false, statusCode: 403, message: "Akses LPJ ditolak." };
    }
    if (
      existing.status !== OrganizerLPJStatus.DRAFT &&
      existing.status !== OrganizerLPJStatus.REVISION_REQUIRED
    ) {
      return {
        ok: false,
        statusCode: 409,
        message: "LPJ yang sudah diajukan atau disetujui tidak dapat diubah.",
      };
    }
    existingPublicIds = existing.evidencePublicIds;
  }

  if (parsed.data.evidenceUrls.length + evidenceFiles.length > MAX_LPJ_EVIDENCE_FILES) {
    return {
      ok: false,
      statusCode: 400,
      message: `Maksimal ${MAX_LPJ_EVIDENCE_FILES} file/tautan bukti per LPJ.`,
    };
  }

  if (
    parsed.data.submitNow &&
    parsed.data.evidenceUrls.length + evidenceFiles.length === 0
  ) {
    return {
      ok: false,
      statusCode: 400,
      message: "Unggah atau sertakan minimal 1 bukti penyaluran sebelum mengirim LPJ.",
      fieldErrors: { evidenceUrls: "Minimal 1 bukti penyaluran wajib dilampirkan." },
    };
  }

  const { totalPaidWithdrawalsCents, usedOrPendingCents } =
    await repo.getProgramLpjCeilingCents(withdrawal.programId, parsed.data.lpjId);
  const realizedCents = toMoneyCents(parsed.data.realizedAmount);
  if (usedOrPendingCents + realizedCents > totalPaidWithdrawalsCents) {
    const remaining =
      totalPaidWithdrawalsCents > usedOrPendingCents
        ? formatMoneyCents(totalPaidWithdrawalsCents - usedOrPendingCents)
        : "0";
    return {
      ok: false,
      statusCode: 409,
      message: `Nominal realisasi melebihi sisa dana pencairan PAID program yang belum ber-LPJ (sisa dapat dilaporkan: Rp ${remaining}).`,
    };
  }

  const uploadedUrls: string[] = [];
  const uploadedPublicIds: string[] = [];

  if (evidenceFiles.length > 0) {
    if (!(deps.isStorageConfigured ?? isCloudinaryConfigured)()) {
      return {
        ok: false,
        statusCode: 503,
        message: "Layanan unggah foto bukti belum dikonfigurasi.",
      };
    }

    const validated: Array<{ bytes: Uint8Array; mimeType: string }> = [];
    for (const file of evidenceFiles) {
      const check = validateImageFile(
        file,
        PROGRAM_UPDATE_IMAGE_MAX_BYTES,
        "foto bukti LPJ",
      );
      if (!check.ok) {
        return { ok: false, statusCode: 400, message: check.message };
      }
      validated.push({ bytes: file.bytes, mimeType: check.mimeType });
    }

    const uploadFn = deps.uploadImage ?? uploadImageToCloudinary;
    const uploads = await Promise.all(
      validated.map((item) =>
        uploadFn({
          bytes: item.bytes,
          mimeType: item.mimeType,
          folder: `${CLOUDINARY_FOLDERS.lpj}/${withdrawal.programId}`,
        }),
      ),
    );
    for (const u of uploads) {
      uploadedUrls.push(u.secureUrl);
      uploadedPublicIds.push(u.publicId);
    }
  }

  const combinedUrls = [...parsed.data.evidenceUrls, ...uploadedUrls];
  const nextStatus = parsed.data.submitNow
    ? OrganizerLPJStatus.SUBMITTED
    : OrganizerLPJStatus.DRAFT;

  try {
    const saved = await repo.upsertLpjInTx({
      lpjId: parsed.data.lpjId,
      withdrawalId: withdrawal.id,
      programId: withdrawal.programId,
      organizerId: withdrawal.organizerId,
      actorId: actor.id,
      title: parsed.data.title,
      realizedAmount: parsed.data.realizedAmount,
      distributedAt: parsed.data.distributedAt,
      recipientDescription: parsed.data.recipientDescription,
      activitySummary: parsed.data.activitySummary,
      evidenceUrls: combinedUrls,
      evidencePublicIds: [...existingPublicIds, ...uploadedPublicIds],
      nextStatus,
      ip: options.ip,
    });
    return { ok: true, lpjId: saved.id, status: nextStatus };
  } catch (error) {
    if (uploadedPublicIds.length > 0) {
      const delFn = deps.deleteAsset ?? ((id: string) => deleteCloudinaryAsset(id));
      await Promise.allSettled(uploadedPublicIds.map((id) => delFn(id)));
    }
    throw error;
  }
}

export async function approveOrganizerLpj(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: {
    repo?: OrganizerLpjRepository;
    now?: () => Date;
    onReportPublished?: (input: ProgramBroadcastInput) => Promise<unknown> | void;
  } = {},
): Promise<
  | { ok: true; distributionId: string; distributionReportId: string }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string }
> {
  if (!hasAdminPermission(actor, "FINANCE_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin keuangan yang dapat menyetujui dan menerbitkan LPJ.",
    };
  }

  const parsed = approveLpjSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "ID LPJ tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const result = await repo.approveAndPublishInTx({
    lpjId: parsed.data.lpjId,
    actorId: actor.id,
    now: (deps.now ?? (() => new Date()))(),
    ip: options.ip,
  });

  if (!result.ok) {
    return result;
  }

  const notifyReport =
    deps.onReportPublished ??
    (!deps.repo
      ? (payload: ProgramBroadcastInput) => dispatchProgramUpdateNotifications(payload)
      : undefined);

  if (notifyReport) {
    void Promise.resolve(
      notifyReport({
        kind: "DISTRIBUTION_REPORT",
        referenceId: result.distributionReportId,
        programId: result.programId,
        headline: result.title,
      }),
    ).catch((err) => {
      console.warn("[organizer-lpj] Gagal memicu broadcast penyaluran", {
        reportId: result.distributionReportId,
        error: err instanceof Error ? err.message : "unknown",
      });
    });
  }

  return {
    ok: true,
    distributionId: result.distributionId,
    distributionReportId: result.distributionReportId,
  };
}

export async function requestOrganizerLpjRevision(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: OrganizerLpjRepository; now?: () => Date } = {},
): Promise<
  | { ok: true }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string }
> {
  if (!hasAdminPermission(actor, "FINANCE_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin keuangan yang dapat meminta revisi LPJ.",
    };
  }

  const parsed = requestLpjRevisionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Catatan revisi tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  return repo.requestRevisionInTx({
    lpjId: parsed.data.lpjId,
    actorId: actor.id,
    revisionNote: parsed.data.revisionNote,
    now: (deps.now ?? (() => new Date()))(),
    ip: options.ip,
  });
}

export async function listOrganizerLpjSubmissions(organizerId: string) {
  const rows = await prisma.organizerLPJSubmission.findMany({
    where: { organizerId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      withdrawalId: true,
      programId: true,
      title: true,
      realizedAmount: true,
      distributedAt: true,
      recipientDescription: true,
      activitySummary: true,
      evidenceUrls: true,
      status: true,
      revisionNote: true,
      distributionReportId: true,
      createdAt: true,
      updatedAt: true,
      program: { select: { title: true, slug: true } },
      withdrawal: { select: { amount: true, transferReference: true, paidAt: true } },
    },
  });

  return rows.map((row) => ({
    ...row,
    realizedAmount: row.realizedAmount.toString(),
    evidenceUrls: parseStoredUrls(row.evidenceUrls),
    withdrawal: {
      ...row.withdrawal,
      amount: row.withdrawal.amount.toString(),
    },
  }));
}

export async function listAdminLpjSubmissions(programId?: string) {
  const rows = await prisma.organizerLPJSubmission.findMany({
    where: {
      ...(programId ? { programId } : {}),
      status: {
        in: [
          OrganizerLPJStatus.SUBMITTED,
          OrganizerLPJStatus.REVISION_REQUIRED,
          OrganizerLPJStatus.APPROVED,
        ],
      },
    },
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    take: 40,
    select: {
      id: true,
      withdrawalId: true,
      programId: true,
      title: true,
      realizedAmount: true,
      distributedAt: true,
      recipientDescription: true,
      activitySummary: true,
      evidenceUrls: true,
      status: true,
      revisionNote: true,
      distributionReportId: true,
      updatedAt: true,
      program: { select: { title: true, slug: true } },
      organizer: { select: { name: true } },
      withdrawal: { select: { amount: true, transferReference: true, paidAt: true } },
    },
  });

  return rows.map((row) => ({
    ...row,
    realizedAmount: row.realizedAmount.toString(),
    evidenceUrls: parseStoredUrls(row.evidenceUrls),
    withdrawal: {
      ...row.withdrawal,
      amount: row.withdrawal.amount.toString(),
    },
  }));
}
