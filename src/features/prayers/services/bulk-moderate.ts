import "server-only";
import { AuditActorType, DonationStatus, PrayerStatus } from "@prisma/client";
import { z } from "zod";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";

export const BULK_MODERATE_MAX_ITEMS = 50;

const bulkModerateSchema = z.object({
  prayerIds: z
    .array(z.string().trim().min(1))
    .min(1, "Pilih minimal 1 doa untuk dimoderasi.")
    .max(
      BULK_MODERATE_MAX_ITEMS,
      `Maksimal ${BULK_MODERATE_MAX_ITEMS} doa per permintaan massal.`,
    ),
  nextStatus: z.enum([PrayerStatus.APPROVED, PrayerStatus.REJECTED]),
  reason: z.string().trim().max(500).optional(),
});

export interface BulkModerateRepository {
  findManyByIds(ids: string[]): Promise<
    Array<{
      id: string;
      status: PrayerStatus;
      donationStatus: DonationStatus | null;
      programSlug: string;
    }>
  >;
  bulkUpdateInTx(input: {
    items: Array<{ id: string; prevStatus: PrayerStatus }>;
    nextStatus: "APPROVED" | "REJECTED";
    reason: string | null;
    actorId: string;
    moderatedAt: Date;
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: BulkModerateRepository = {
  async findManyByIds(ids) {
    const rows = await prisma.donationPrayer.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        status: true,
        program: { select: { slug: true } },
        donation: { select: { status: true } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      status: r.status,
      donationStatus: r.donation?.status ?? null,
      programSlug: r.program.slug,
    }));
  },
  bulkUpdateInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const ids = input.items.map((i) => i.id);
      await tx.donationPrayer.updateMany({
        where: { id: { in: ids } },
        data: {
          status: input.nextStatus,
          rejectionReason:
            input.nextStatus === PrayerStatus.REJECTED ? input.reason : null,
          moderatedById: input.actorId,
          moderatedAt: input.moderatedAt,
        },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.PRAYER_BULK_MODERATED,
        entityType: "DonationPrayer",
        entityId: `bulk:${ids.length}`,
        before: { items: input.items },
        after: {
          status: input.nextStatus,
          count: ids.length,
          ...(input.reason ? { reason: input.reason } : {}),
        },
        ip: input.ip ?? null,
      });
    }),
};

export async function bulkModeratePrayers(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: BulkModerateRepository; now?: () => Date } = {},
): Promise<
  | { ok: true; count: number; programSlugs: string[] }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string }
> {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Hanya moderator admin yang dapat memoderasi doa." };
  }

  const parsed = bulkModerateSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Permintaan moderasi massal tidak valid.",
    };
  }

  const uniqueIds = Array.from(new Set(parsed.data.prayerIds));
  const repo = deps.repo ?? prismaRepo;
  const rows = await repo.findManyByIds(uniqueIds);
  if (rows.length !== uniqueIds.length) {
    return { ok: false, statusCode: 404, message: "Sebagian doa tidak ditemukan." };
  }

  if (parsed.data.nextStatus === PrayerStatus.APPROVED) {
    const unpaid = rows.find((r) => r.donationStatus !== DonationStatus.PAID);
    if (unpaid) {
      return {
        ok: false,
        statusCode: 409,
        message: "Doa dari donasi yang belum PAID tidak dapat disetujui.",
      };
    }
  }

  await repo.bulkUpdateInTx({
    items: rows.map((r) => ({ id: r.id, prevStatus: r.status })),
    nextStatus: parsed.data.nextStatus,
    reason: parsed.data.reason?.trim() || null,
    actorId: actor.id,
    moderatedAt: (deps.now ?? (() => new Date()))(),
    ip: options.ip,
  });

  return {
    ok: true,
    count: rows.length,
    programSlugs: Array.from(new Set(rows.map((r) => r.programSlug))),
  };
}
