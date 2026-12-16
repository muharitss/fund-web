import "server-only";
import {
  AuditActorType,
  DistributionReportStatus,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import {
  formatMoneyCents,
  toMoneyCents,
} from "@/features/withdrawals/services/get-available-balance";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { createDistributionReportSchema } from "@/lib/validations/distribution";

export interface DistributionSelectionRow {
  id: string;
  programId: string;
  amount: string;
  distributedAt: Date;
}

export interface CreateReportRepository {
  findDistributionsByIds(ids: string[]): Promise<DistributionSelectionRow[]>;
  findReportById(
    id: string,
  ): Promise<{ id: string; programId: string; status: DistributionReportStatus } | null>;
  createReportInTx(input: {
    actorId: string;
    programId: string;
    title: string;
    summary: string;
    periodStart: Date;
    periodEnd: Date;
    totalDistributed: string;
    distributionIds: string[];
    attachmentUrls?: string[];
    revisionOfId: string | null;
    revisionNote: string | null;
    isDemo: boolean;
    ip?: string | null;
  }): Promise<{ id: string }>;
  updateDraftReportInTx(input: {
    reportId: string;
    actorId: string;
    title: string;
    summary: string;
    periodStart: Date;
    periodEnd: Date;
    totalDistributed: string;
    distributionIds: string[];
    attachmentUrls?: string[];
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: CreateReportRepository = {
  async findDistributionsByIds(ids) {
    const rows = await prisma.distribution.findMany({
      where: { id: { in: ids } },
      select: { id: true, programId: true, amount: true, distributedAt: true },
    });
    return rows.map((r) => ({ ...r, amount: r.amount.toString() }));
  },
  findReportById: (id) =>
    prisma.distributionReport.findUnique({
      where: { id },
      select: { id: true, programId: true, status: true },
    }),
  createReportInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const created = await tx.distributionReport.create({
        data: {
          programId: input.programId,
          title: input.title,
          summary: input.summary,
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
          totalDistributed: input.totalDistributed,
          status: DistributionReportStatus.DRAFT,
          attachmentUrls: input.attachmentUrls ?? [],
          revisionOfId: input.revisionOfId,
          revisionNote: input.revisionNote,
          createdById: input.actorId,
          isDemo: input.isDemo,
          items: {
            create: input.distributionIds.map((distributionId) => ({
              distributionId,
            })),
          },
        },
        select: { id: true },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.DISTRIBUTION_REPORT_CREATED,
        entityType: "DistributionReport",
        entityId: created.id,
        after: {
          programId: input.programId,
          totalDistributed: input.totalDistributed,
          distributionCount: input.distributionIds.length,
          revisionOfId: input.revisionOfId,
        },
        ip: input.ip ?? null,
      });

      return created;
    }),
  updateDraftReportInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.distributionReportItem.deleteMany({
        where: { reportId: input.reportId },
      });
      await tx.distributionReport.update({
        where: { id: input.reportId },
        data: {
          title: input.title,
          summary: input.summary,
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
          totalDistributed: input.totalDistributed,
          ...(input.attachmentUrls ? { attachmentUrls: input.attachmentUrls } : {}),
          items: {
            create: input.distributionIds.map((distributionId) => ({
              distributionId,
            })),
          },
        },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.DISTRIBUTION_REPORT_UPDATED,
        entityType: "DistributionReport",
        entityId: input.reportId,
        after: {
          totalDistributed: input.totalDistributed,
          distributionCount: input.distributionIds.length,
        },
        ip: input.ip ?? null,
      });
    }),
};

function validateAndSumDistributions(
  rows: DistributionSelectionRow[],
  expectedIds: string[],
  programId: string,
  periodStart: Date,
  periodEnd: Date,
): { ok: true; totalDistributed: string } | { ok: false; message: string } {
  const uniqueIds = Array.from(new Set(expectedIds));
  if (rows.length !== uniqueIds.length) {
    return { ok: false, message: "Sebagian data penyaluran yang dipilih tidak ditemukan." };
  }

  const startMs = periodStart.getTime();
  // Sertakan seluruh hari akhir periode
  const endMs = periodEnd.getTime() + 86_399_999;

  let totalCents = 0n;
  for (const row of rows) {
    if (row.programId !== programId) {
      return {
        ok: false,
        message: "Laporan hanya boleh memuat penyaluran dari program yang sama.",
      };
    }
    const timeMs = row.distributedAt.getTime();
    if (timeMs < startMs || timeMs > endMs) {
      return {
        ok: false,
        message: "Seluruh penyaluran terpilih harus berada dalam rentang periode laporan.",
      };
    }
    totalCents += toMoneyCents(row.amount);
  }

  return { ok: true, totalDistributed: formatMoneyCents(totalCents) };
}

export async function createDistributionReport(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: CreateReportRepository } = {},
): Promise<
  | { ok: true; reportId: string; totalDistributed: string }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string }
> {
  if (!hasAdminPermission(actor, "FINANCE_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin keuangan yang dapat membuat laporan penyaluran.",
    };
  }

  const parsed = createDistributionReportSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data laporan tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const data = parsed.data;

  if (data.revisionOfId) {
    const parent = await repo.findReportById(data.revisionOfId);
    if (!parent || parent.programId !== data.programId) {
      return {
        ok: false,
        statusCode: 404,
        message: "Laporan asal untuk revisi tidak ditemukan pada program ini.",
      };
    }
  }

  const uniqueIds = Array.from(new Set(data.distributionIds));
  const distributions = await repo.findDistributionsByIds(uniqueIds);
  const sumCheck = validateAndSumDistributions(
    distributions,
    uniqueIds,
    data.programId,
    data.periodStart,
    data.periodEnd,
  );
  if (!sumCheck.ok) {
    return { ok: false, statusCode: 400, message: sumCheck.message };
  }

  const created = await repo.createReportInTx({
    actorId: actor.id,
    programId: data.programId,
    title: data.title,
    summary: data.summary,
    periodStart: data.periodStart,
    periodEnd: data.periodEnd,
    totalDistributed: sumCheck.totalDistributed,
    distributionIds: uniqueIds,
    attachmentUrls: data.attachmentUrls,
    revisionOfId: data.revisionOfId,
    revisionNote: data.revisionNote,
    isDemo: data.isDemo,
    ip: options.ip,
  });

  return {
    ok: true,
    reportId: created.id,
    totalDistributed: sumCheck.totalDistributed,
  };
}

export async function updateDraftDistributionReport(
  actor: CurrentUser | null,
  reportId: string,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: CreateReportRepository } = {},
): Promise<
  | { ok: true; totalDistributed: string }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string }
> {
  if (!hasAdminPermission(actor, "FINANCE_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Akses ditolak." };
  }

  const repo = deps.repo ?? prismaRepo;
  const existing = await repo.findReportById(reportId);
  if (!existing) {
    return { ok: false, statusCode: 404, message: "Laporan tidak ditemukan." };
  }

  if (existing.status === DistributionReportStatus.PUBLISHED) {
    return {
      ok: false,
      statusCode: 409,
      message:
        "Laporan yang sudah diterbitkan bersifat immutable dan tidak dapat diubah langsung. Buat laporan revisi baru.",
    };
  }

  const parsed = createDistributionReportSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data laporan tidak valid.",
    };
  }

  const data = parsed.data;
  if (data.programId !== existing.programId) {
    return {
      ok: false,
      statusCode: 400,
      message: "Program laporan tidak dapat diubah.",
    };
  }

  const uniqueIds = Array.from(new Set(data.distributionIds));
  const distributions = await repo.findDistributionsByIds(uniqueIds);
  const sumCheck = validateAndSumDistributions(
    distributions,
    uniqueIds,
    data.programId,
    data.periodStart,
    data.periodEnd,
  );
  if (!sumCheck.ok) {
    return { ok: false, statusCode: 400, message: sumCheck.message };
  }

  await repo.updateDraftReportInTx({
    reportId,
    actorId: actor.id,
    title: data.title,
    summary: data.summary,
    periodStart: data.periodStart,
    periodEnd: data.periodEnd,
    totalDistributed: sumCheck.totalDistributed,
    distributionIds: uniqueIds,
    attachmentUrls: data.attachmentUrls,
    ip: options.ip,
  });

  return { ok: true, totalDistributed: sumCheck.totalDistributed };
}
