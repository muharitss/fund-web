import "server-only";
import {
  AuditActorType,
  DistributionReportStatus,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import {
  dispatchProgramUpdateNotifications,
  type ProgramBroadcastInput,
} from "@/features/notifications/services/dispatch-program-update";
import {
  formatMoneyCents,
  toMoneyCents,
} from "@/features/withdrawals/services/get-available-balance";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";

export interface PublishReportRepository {
  findById(reportId: string): Promise<{
    id: string;
    programId?: string;
    title?: string;
    status: DistributionReportStatus;
    itemAmounts: string[];
  } | null>;
  publishInTx(input: {
    reportId: string;
    totalDistributed: string;
    publishedAt: Date;
    actorId: string;
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: PublishReportRepository = {
  async findById(reportId) {
    const row = await prisma.distributionReport.findUnique({
      where: { id: reportId },
      select: {
        id: true,
        programId: true,
        title: true,
        status: true,
        items: {
          select: { distribution: { select: { amount: true } } },
        },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      programId: row.programId,
      title: row.title,
      status: row.status,
      itemAmounts: row.items.map((i) => i.distribution.amount.toString()),
    };
  },
  publishInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.distributionReport.update({
        where: { id: input.reportId },
        data: {
          status: DistributionReportStatus.PUBLISHED,
          totalDistributed: input.totalDistributed,
          publishedAt: input.publishedAt,
        },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.DISTRIBUTION_REPORT_PUBLISHED,
        entityType: "DistributionReport",
        entityId: input.reportId,
        before: { status: DistributionReportStatus.DRAFT },
        after: {
          status: DistributionReportStatus.PUBLISHED,
          totalDistributed: input.totalDistributed,
          publishedAt: input.publishedAt.toISOString(),
        },
        ip: input.ip ?? null,
      });
    }),
};

export async function publishDistributionReport(
  actor: CurrentUser | null,
  reportId: string,
  options: { ip?: string | null } = {},
  deps: {
    repo?: PublishReportRepository;
    now?: () => Date;
    onReportPublished?: (input: ProgramBroadcastInput) => Promise<unknown> | void;
  } = {},
): Promise<
  | { ok: true }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string }
> {
  if (!hasAdminPermission(actor, "FINANCE_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang dapat mempublikasikan laporan penyaluran.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const report = await repo.findById(reportId);
  if (!report) {
    return { ok: false, statusCode: 404, message: "Laporan penyaluran tidak ditemukan." };
  }

  if (report.status === DistributionReportStatus.PUBLISHED) {
    return { ok: false, statusCode: 409, message: "Laporan sudah diterbitkan." };
  }

  if (report.itemAmounts.length === 0) {
    return {
      ok: false,
      statusCode: 400,
      message: "Laporan tidak memiliki entri penyaluran terkait.",
    };
  }

  let totalCents = 0n;
  for (const amt of report.itemAmounts) {
    totalCents += toMoneyCents(amt);
  }

  await repo.publishInTx({
    reportId: report.id,
    totalDistributed: formatMoneyCents(totalCents),
    publishedAt: (deps.now ?? (() => new Date()))(),
    actorId: actor.id,
    ip: options.ip,
  });

  if (report.programId) {
    const notifyReport =
      deps.onReportPublished ??
      (!deps.repo
        ? (payload: ProgramBroadcastInput) => dispatchProgramUpdateNotifications(payload)
        : undefined);
    if (notifyReport) {
      void Promise.resolve(
        notifyReport({
          kind: "DISTRIBUTION_REPORT",
          referenceId: report.id,
          programId: report.programId,
          headline: report.title ?? "Laporan Penyaluran",
        }),
      ).catch((err) => {
        console.warn("[distribution-report] Gagal memicu broadcast penyaluran", {
          reportId: report.id,
          error: err instanceof Error ? err.message : "unknown",
        });
      });
    }
  }

  return { ok: true };
}
