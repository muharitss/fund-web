import "server-only";
import type { DonationStatus, ZakatType } from "@prisma/client";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";
import { prisma } from "@/lib/db/prisma";

export interface RecentActivityItem {
  kind: "DONATION" | "ZAKAT";
  id: string;
  orderId: string;
  title: string;
  amount: string;
  status: DonationStatus;
  createdAt: Date;
  paidAt: Date | null;
  href: string;
}

export interface RecentActivityRepository {
  findRecentDonations(
    userId: string,
    take: number,
  ): Promise<
    Array<{
      id: string;
      orderId: string;
      amount: { toString(): string };
      status: DonationStatus;
      createdAt: Date;
      paidAt: Date | null;
      program: { title: string };
    }>
  >;
  findRecentZakat(
    userId: string,
    take: number,
  ): Promise<
    Array<{
      id: string;
      orderId: string;
      zakatType: ZakatType;
      amount: { toString(): string };
      status: DonationStatus;
      createdAt: Date;
      paidAt: Date | null;
    }>
  >;
}

const prismaRepo: RecentActivityRepository = {
  findRecentDonations: (userId, take) =>
    prisma.donation.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take,
      select: {
        id: true,
        orderId: true,
        amount: true,
        status: true,
        createdAt: true,
        paidAt: true,
        program: { select: { title: true } },
      },
    }),
  findRecentZakat: (userId, take) =>
    prisma.zakatTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take,
      select: {
        id: true,
        orderId: true,
        zakatType: true,
        amount: true,
        status: true,
        createdAt: true,
        paidAt: true,
      },
    }),
};

export async function getRecentActivity(
  userId: string,
  limit = 3,
  repo: RecentActivityRepository = prismaRepo,
): Promise<RecentActivityItem[]> {
  const safeLimit = Math.max(1, Math.min(limit, 20));
  const [donations, zakats] = await Promise.all([
    repo.findRecentDonations(userId, safeLimit),
    repo.findRecentZakat(userId, safeLimit),
  ]);

  const merged: RecentActivityItem[] = [
    ...donations.map((d) => ({
      kind: "DONATION" as const,
      id: d.id,
      orderId: d.orderId,
      title: d.program.title,
      amount: d.amount.toString(),
      status: d.status,
      createdAt: d.createdAt,
      paidAt: d.paidAt,
      href: `/akun/riwayat/${d.id}`,
    })),
    ...zakats.map((z) => ({
      kind: "ZAKAT" as const,
      id: z.id,
      orderId: z.orderId,
      title: ZAKAT_TYPE_LABELS[z.zakatType],
      amount: z.amount.toString(),
      status: z.status,
      createdAt: z.createdAt,
      paidAt: z.paidAt,
      href: `/akun/riwayat/zakat/${z.id}`,
    })),
  ];

  merged.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return merged.slice(0, safeLimit);
}
