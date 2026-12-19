import "server-only";
import {
  AdminSubRole,
  AuditActorType,
  NotificationCategory,
  ProgramReportReason,
  ProgramReportStatus,
  ProgramStatus,
  Role,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { createNotification } from "@/features/notifications/services/notifications";
import { canTransitionProgramStatus } from "@/features/programs/program-status";
import { PUBLIC_PROGRAM_STATUSES } from "@/features/programs/services/types";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  checkProgramReportRateLimit,
  getDefaultRateLimitStore,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";
import {
  createProgramReportSchema,
  reviewProgramReportSchema,
} from "@/lib/validations/program-report";

export interface ProgramReportRepository {
  findPublicProgram(programId: string): Promise<{ id: string } | null>;
  createReport(input: {
    programId: string;
    reporterUserId: string | null;
    reporterEmail: string | null;
    reason: ProgramReportReason;
    details: string;
  }): Promise<{ id: string }>;
  findAdminReviewer(
    adminId: string,
  ): Promise<{ id: string; role: Role; adminSubRole?: AdminSubRole | null } | null>;
  reviewReportTransaction(input: {
    reportId: string;
    status: "REVIEWED" | "DISMISSED";
    adminNote: string | null;
    suspendProgram: boolean;
    adminId: string;
    ip: string;
    now: Date;
  }): Promise<"OK" | "NOT_FOUND" | "INVALID_TRANSITION">;
}

const prismaRepo: ProgramReportRepository = {
  findPublicProgram: (programId) =>
    prisma.program.findFirst({
      where: {
        id: programId,
        status: { in: PUBLIC_PROGRAM_STATUSES },
      },
      select: { id: true },
    }),
  createReport: (input) =>
    prisma.programReport.create({
      data: {
        programId: input.programId,
        reporterUserId: input.reporterUserId,
        reporterEmail: input.reporterEmail,
        reason: input.reason,
        details: input.details,
      },
      select: { id: true },
    }),
  findAdminReviewer: (adminId) =>
    prisma.user.findUnique({
      where: { id: adminId },
      select: { id: true, role: true, adminSubRole: true },
    }),
  async reviewReportTransaction({
    reportId,
    status,
    adminNote,
    suspendProgram,
    adminId,
    ip,
    now,
  }) {
    return prisma.$transaction(async (tx) => {
      const report = await tx.programReport.findUnique({
        where: { id: reportId },
        select: {
          id: true,
          status: true,
          programId: true,
          program: {
            select: {
              status: true,
              title: true,
              organizer: { select: { userId: true } },
            },
          },
        },
      });
      if (!report) return "NOT_FOUND";

      const shouldSuspend =
        suspendProgram &&
        status === ProgramReportStatus.REVIEWED &&
        report.program.status !== ProgramStatus.SUSPENDED;

      if (
        shouldSuspend &&
        !canTransitionProgramStatus(report.program.status, ProgramStatus.SUSPENDED)
      ) {
        return "INVALID_TRANSITION";
      }

      await tx.programReport.update({
        where: { id: reportId },
        data: {
          status,
          adminNote,
          reviewedById: adminId,
          reviewedAt: now,
        },
      });

      if (shouldSuspend) {
        const reason =
          adminNote?.trim() ||
          "Ditangguhkan oleh admin berdasarkan tinjauan aduan program.";
        await tx.program.update({
          where: { id: report.programId },
          data: {
            status: ProgramStatus.SUSPENDED,
            rejectionReason: reason,
          },
        });
        await writeAuditLog(tx, {
          actorId: adminId,
          actorType: AuditActorType.ADMIN,
          action: AUDIT_ACTIONS.PROGRAM_SUSPENDED,
          entityType: "Program",
          entityId: report.programId,
          before: { status: report.program.status },
          after: { status: ProgramStatus.SUSPENDED, reportId, reason },
          ip,
        });
        if (report.program.organizer?.userId) {
          await createNotification(tx, {
            userId: report.program.organizer.userId,
            type: AUDIT_ACTIONS.PROGRAM_SUSPENDED,
            category: NotificationCategory.SYSTEM,
            title: "Program Ditangguhkan",
            body: `Program "${report.program.title}" ditangguhkan oleh admin. Alasan: ${reason}`,
            actionUrl: `/organizer/program/${report.programId}`,
          });
        }
      }

      await writeAuditLog(tx, {
        actorId: adminId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.PROGRAM_REPORT_REVIEWED,
        entityType: "ProgramReport",
        entityId: reportId,
        before: { status: report.status },
        after: { status, adminNote, suspendProgram },
        ip,
      });

      return "OK";
    });
  },
};

export type SubmitProgramReportResult =
  | { ok: true; reportId: string }
  | {
      ok: false;
      statusCode: number;
      message: string;
      fieldErrors?: Record<string, string>;
      retryAfterSeconds?: number;
    };

export async function submitProgramReport(
  rawInput: unknown,
  context: { userId: string | null; clientIp: string },
  deps: { repo?: ProgramReportRepository; rateLimitStore?: AnyRateLimitStore } = {},
): Promise<SubmitProgramReportResult> {
  const store = deps.rateLimitStore ?? getDefaultRateLimitStore();
  const limit = await checkProgramReportRateLimit(context.clientIp, store);
  if (!limit.allowed) {
    return {
      ok: false,
      statusCode: 429,
      message: `Terlalu banyak laporan dikirim. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      retryAfterSeconds: limit.retryAfterSeconds,
    };
  }

  const parsed = createProgramReportSchema.safeParse(rawInput);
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
      message: "Periksa kembali isi laporan Anda.",
      fieldErrors,
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const program = await repo.findPublicProgram(parsed.data.programId);
  if (!program) {
    return {
      ok: false,
      statusCode: 404,
      message: "Program tidak ditemukan atau tidak aktif.",
    };
  }

  const created = await repo.createReport({
    programId: program.id,
    reporterUserId: context.userId,
    reporterEmail: parsed.data.reporterEmail || null,
    reason: parsed.data.reason,
    details: parsed.data.details,
  });

  return { ok: true, reportId: created.id };
}

export async function reviewProgramReport(
  rawInput: unknown,
  context: { adminId: string; ip: string },
  deps: { repo?: ProgramReportRepository; now?: () => Date } = {},
): Promise<{ ok: true } | { ok: false; statusCode: number; message: string }> {
  const parsed = reviewProgramReportSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data tinjauan tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const reviewer = await repo.findAdminReviewer(context.adminId);
  if (!hasAdminPermission(reviewer, "VERIFIER_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang berwenang meninjau aduan program.",
    };
  }

  const res = await repo.reviewReportTransaction({
    reportId: parsed.data.reportId,
    status: parsed.data.status,
    adminNote: parsed.data.adminNote || null,
    suspendProgram: parsed.data.suspendProgram,
    adminId: context.adminId,
    ip: context.ip,
    now: deps.now ? deps.now() : new Date(),
  });

  if (res === "NOT_FOUND") {
    return { ok: false, statusCode: 404, message: "Aduan tidak ditemukan." };
  }
  if (res === "INVALID_TRANSITION") {
    return {
      ok: false,
      statusCode: 409,
      message: "Program dengan status saat ini tidak dapat ditangguhkan.",
    };
  }

  return { ok: true };
}

export async function listProgramReportsForAdmin(input: {
  status?: ProgramReportStatus;
  page?: number;
}) {
  const status = input.status ?? ProgramReportStatus.OPEN;
  const page = Math.max(1, input.page ?? 1);
  const pageSize = 20;

  const [items, total] = await Promise.all([
    prisma.programReport.findMany({
      where: { status },
      orderBy: [{ createdAt: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        reason: true,
        details: true,
        status: true,
        reporterEmail: true,
        adminNote: true,
        reviewedAt: true,
        createdAt: true,
        program: {
          select: {
            id: true,
            title: true,
            slug: true,
            status: true,
          },
        },
        reporterUser: { select: { name: true, email: true } },
        reviewedBy: { select: { name: true, email: true } },
      },
    }),
    prisma.programReport.count({ where: { status } }),
  ]);

  return {
    items,
    activeStatus: status,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
