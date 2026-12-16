import "server-only";
import { createHash } from "crypto";
import { PrayerStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  checkPrayerAmenRateLimit,
  getDefaultRateLimitStore,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";

export const VISITOR_COOKIE_NAME = "fz_visitor";

export function hashVisitorToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export interface ToggleAmenInput {
  prayerId: string;
  userId: string | null;
  visitorHash: string | null;
  clientIp: string;
}

export interface AmenRepository {
  toggleApprovedPrayerAmen(input: {
    prayerId: string;
    userId: string | null;
    visitorHash: string | null;
  }): Promise<
    | { status: "NOT_FOUND" }
    | { status: "NOT_APPROVED" }
    | { status: "OK"; amened: boolean; amenCount: number }
  >;
}

const prismaRepo: AmenRepository = {
  async toggleApprovedPrayerAmen({ prayerId, userId, visitorHash }) {
    return prisma.$transaction(async (tx) => {
      const prayer = await tx.donationPrayer.findUnique({
        where: { id: prayerId },
        select: {
          id: true,
          status: true,
          amenCount: true,
          program: { select: { title: true } },
          donation: { select: { userId: true } },
        },
      });

      if (!prayer) return { status: "NOT_FOUND" };
      if (prayer.status !== PrayerStatus.APPROVED) {
        return { status: "NOT_APPROVED" };
      }

      const existing = userId
        ? await tx.prayerAmen.findUnique({
            where: { prayerId_userId: { prayerId, userId } },
            select: { id: true },
          })
        : visitorHash
          ? await tx.prayerAmen.findUnique({
              where: { prayerId_visitorHash: { prayerId, visitorHash } },
              select: { id: true },
            })
          : null;

      if (existing) {
        await tx.prayerAmen.delete({ where: { id: existing.id } });
        const nextCount = Math.max(0, prayer.amenCount - 1);
        await tx.donationPrayer.update({
          where: { id: prayerId },
          data: { amenCount: nextCount },
        });
        return { status: "OK", amened: false, amenCount: nextCount };
      }

      await tx.prayerAmen.create({
        data: {
          prayerId,
          userId: userId ?? null,
          visitorHash: userId ? null : visitorHash,
        },
      });

      const updated = await tx.donationPrayer.update({
        where: { id: prayerId },
        data: { amenCount: { increment: 1 } },
        select: { amenCount: true },
      });

      const recipientUserId = prayer.donation?.userId;
      if (
        recipientUserId &&
        recipientUserId !== userId &&
        (updated.amenCount === 1 || updated.amenCount % 5 === 0)
      ) {
        await tx.notification.create({
          data: {
            userId: recipientUserId,
            type: "PRAYER_AMEN_MILESTONE",
            title: "Doa Anda Diaminkan",
            body:
              updated.amenCount === 1
                ? `Seseorang turut mengaminkan doa Anda pada program "${prayer.program.title}".`
                : `${updated.amenCount} orang telah turut mengaminkan doa Anda pada program "${prayer.program.title}".`,
          },
        });
      }

      return { status: "OK", amened: true, amenCount: updated.amenCount };
    });
  },
};

export type TogglePrayerAmenResult =
  | { ok: true; amened: boolean; amenCount: number }
  | { ok: false; statusCode: number; message: string; retryAfterSeconds?: number };

export async function togglePrayerAmen(
  input: ToggleAmenInput,
  deps: { repo?: AmenRepository; rateLimitStore?: AnyRateLimitStore } = {},
): Promise<TogglePrayerAmenResult> {
  const store = deps.rateLimitStore ?? getDefaultRateLimitStore();
  const limit = await checkPrayerAmenRateLimit(input.clientIp, store);
  if (!limit.allowed) {
    return {
      ok: false,
      statusCode: 429,
      message: `Terlalu banyak interaksi. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      retryAfterSeconds: limit.retryAfterSeconds,
    };
  }

  if (!input.prayerId.trim() || (!input.userId && !input.visitorHash)) {
    return {
      ok: false,
      statusCode: 400,
      message: "Identitas interaksi tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const res = await repo.toggleApprovedPrayerAmen({
    prayerId: input.prayerId.trim(),
    userId: input.userId,
    visitorHash: input.visitorHash,
  });

  if (res.status === "NOT_FOUND") {
    return { ok: false, statusCode: 404, message: "Doa tidak ditemukan." };
  }
  if (res.status === "NOT_APPROVED") {
    return {
      ok: false,
      statusCode: 400,
      message: "Hanya doa yang telah disetujui yang dapat diaminkan.",
    };
  }

  return { ok: true, amened: res.amened, amenCount: res.amenCount };
}

export async function getAmenedPrayerIds(input: {
  prayerIds: string[];
  userId: string | null;
  visitorHash: string | null;
}): Promise<Set<string>> {
  if (input.prayerIds.length === 0 || (!input.userId && !input.visitorHash)) {
    return new Set();
  }

  const rows = await prisma.prayerAmen.findMany({
    where: {
      prayerId: { in: input.prayerIds },
      ...(input.userId
        ? { userId: input.userId }
        : { visitorHash: input.visitorHash! }),
    },
    select: { prayerId: true },
  });

  return new Set(rows.map((r) => r.prayerId));
}

export async function getViewerAmenedPrayerIds(
  prayerIds: string[],
  userId: string | null,
  visitorCookieValue: string | undefined,
): Promise<string[]> {
  if (prayerIds.length === 0) return [];
  const visitorHash = visitorCookieValue?.trim()
    ? hashVisitorToken(visitorCookieValue.trim())
    : null;
  const set = await getAmenedPrayerIds({ prayerIds, userId, visitorHash });
  return [...set];
}
