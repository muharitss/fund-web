import "server-only";
import { AuditActorType, DonationStatus, PrayerStatus } from "@prisma/client";
import { z } from "zod";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";

const moderatePrayerSchema = z.object({
  prayerId: z.string().trim().min(1),
  nextStatus: z.nativeEnum(PrayerStatus),
  reason: z.string().trim().max(500).optional(),
});

export interface ModeratePrayerRepository {
  findById(id: string): Promise<{
    id: string;
    status: PrayerStatus;
    donationStatus: DonationStatus | null;
    programSlug: string;
  } | null>;
  updateInTx(input: {
    prayerId: string;
    fromStatus: PrayerStatus;
    toStatus: PrayerStatus;
    reason: string | null;
    actorId: string;
    moderatedAt: Date;
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: ModeratePrayerRepository = {
  async findById(id) {
    const row = await prisma.donationPrayer.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        program: { select: { slug: true } },
        donation: { select: { status: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      status: row.status,
      donationStatus: row.donation?.status ?? null,
      programSlug: row.program.slug,
    };
  },
  updateInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.donationPrayer.update({
        where: { id: input.prayerId },
        data: {
          status: input.toStatus,
          rejectionReason: input.toStatus === PrayerStatus.REJECTED ? input.reason : null,
          moderatedById: input.actorId,
          moderatedAt: input.moderatedAt,
        },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.PRAYER_MODERATED,
        entityType: "DonationPrayer",
        entityId: input.prayerId,
        before: { status: input.fromStatus },
        after: {
          status: input.toStatus,
          ...(input.reason ? { reason: input.reason } : {}),
        },
        ip: input.ip ?? null,
      });
    }),
};

export async function moderatePrayer(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: ModeratePrayerRepository; now?: () => Date } = {},
): Promise<
  | { ok: true; programSlug: string }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string }
> {
  if (!hasAdminPermission(actor, "MODERATOR_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Hanya moderator admin yang dapat memoderasi doa." };
  }

  const parsed = moderatePrayerSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, statusCode: 400, message: "Data moderasi doa tidak valid." };
  }

  const repo = deps.repo ?? prismaRepo;
  const prayer = await repo.findById(parsed.data.prayerId);
  if (!prayer) {
    return { ok: false, statusCode: 404, message: "Doa donatur tidak ditemukan." };
  }

  if (
    parsed.data.nextStatus === PrayerStatus.APPROVED &&
    prayer.donationStatus !== DonationStatus.PAID
  ) {
    return {
      ok: false,
      statusCode: 409,
      message: "Doa dari donasi yang belum berstatus PAID tidak dapat disetujui.",
    };
  }

  await repo.updateInTx({
    prayerId: prayer.id,
    fromStatus: prayer.status,
    toStatus: parsed.data.nextStatus,
    reason: parsed.data.reason?.trim() || null,
    actorId: actor.id,
    moderatedAt: (deps.now ?? (() => new Date()))(),
    ip: options.ip,
  });

  return { ok: true, programSlug: prayer.programSlug };
}
