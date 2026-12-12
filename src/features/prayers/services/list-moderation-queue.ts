import "server-only";
import { DonationStatus, PrayerStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function listPrayerModerationQueue(params: {
  status?: PrayerStatus;
  programId?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 25));
  const targetStatus = params.status ?? PrayerStatus.PENDING;

  // Doa dari donasi yang belum PAID tidak pernah masuk antrean aktif maupun disetujui.
  const where: Prisma.DonationPrayerWhereInput = {
    status: targetStatus,
    donation: { status: DonationStatus.PAID },
    ...(params.programId ? { programId: params.programId } : {}),
  };

  const [total, items, programs] = await Promise.all([
    prisma.donationPrayer.count({ where }),
    prisma.donationPrayer.findMany({
      where,
      orderBy: {
        createdAt: targetStatus === PrayerStatus.PENDING ? "asc" : "desc",
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        displayName: true,
        isAnonymous: true,
        message: true,
        status: true,
        rejectionReason: true,
        createdAt: true,
        program: { select: { id: true, title: true, slug: true } },
        donation: {
          select: {
            id: true,
            orderId: true,
            donorName: true,
            status: true,
          },
        },
      },
    }),
    prisma.program.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
  ]);

  return {
    items: items.map((row) => ({
      ...row,
      realDonorName: row.donation?.donorName ?? row.displayName,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    programs,
    activeStatus: targetStatus,
  };
}
