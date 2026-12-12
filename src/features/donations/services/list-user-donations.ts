import "server-only";
import { DonationStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  donationHistoryQuerySchema,
  type DonationHistoryQuery,
  type DonationHistoryStatusFilter,
} from "@/lib/validations/donation";

export const USER_DONATIONS_PAGE_SIZE = 10;

export interface UserDonationListItem {
  id: string;
  orderId: string;
  amount: string;
  status: DonationStatus;
  createdAt: Date;
  paidAt: Date | null;
  program: {
    id: string;
    slug: string;
    title: string;
  };
}

export interface UserDonationListResult {
  items: UserDonationListItem[];
  total: number;
  page: number;
  totalPages: number;
  filter: DonationHistoryStatusFilter;
  search?: string;
}

export interface ListUserDonationsRepository {
  countAndFind(input: {
    userId: string;
    statuses?: DonationStatus[];
    search?: string;
    skip: number;
    take: number;
  }): Promise<{
    total: number;
    items: Array<{
      id: string;
      orderId: string;
      amount: { toString(): string };
      status: DonationStatus;
      createdAt: Date;
      paidAt: Date | null;
      program: { id: string; slug: string; title: string };
    }>;
  }>;
}

const prismaRepo: ListUserDonationsRepository = {
  async countAndFind({ userId, statuses, search, skip, take }) {
    const where: Prisma.DonationWhereInput = {
      userId,
      ...(statuses ? { status: { in: statuses } } : {}),
      ...(search
        ? {
            OR: [
              { orderId: { contains: search, mode: "insensitive" } },
              { program: { title: { contains: search, mode: "insensitive" } } },
            ],
          }
        : {}),
    };

    const [total, items] = await prisma.$transaction([
      prisma.donation.count({ where }),
      prisma.donation.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        select: {
          id: true,
          orderId: true,
          amount: true,
          status: true,
          createdAt: true,
          paidAt: true,
          program: {
            select: { id: true, slug: true, title: true },
          },
        },
      }),
    ]);

    return { total, items };
  },
};

function mapStatusFilter(
  filter: DonationHistoryStatusFilter,
): DonationStatus[] | undefined {
  if (filter === "berhasil") return [DonationStatus.PAID];
  if (filter === "menunggu") return [DonationStatus.PENDING];
  if (filter === "gagal") {
    return [
      DonationStatus.FAILED,
      DonationStatus.EXPIRED,
      DonationStatus.CANCELLED,
      DonationStatus.REFUNDED,
    ];
  }
  return undefined;
}

export async function listUserDonations(
  userId: string,
  rawQuery: Record<string, string | string[] | undefined>,
  repo: ListUserDonationsRepository = prismaRepo,
): Promise<UserDonationListResult> {
  const parsed: DonationHistoryQuery = donationHistoryQuerySchema.parse({
    status: Array.isArray(rawQuery.status) ? rawQuery.status[0] : rawQuery.status,
    halaman: Array.isArray(rawQuery.halaman)
      ? rawQuery.halaman[0]
      : rawQuery.halaman,
    q: Array.isArray(rawQuery.q) ? rawQuery.q[0] : rawQuery.q,
  });

  const statuses = mapStatusFilter(parsed.status);
  const skip = (parsed.halaman - 1) * USER_DONATIONS_PAGE_SIZE;

  const { total, items } = await repo.countAndFind({
    userId,
    statuses,
    search: parsed.q,
    skip,
    take: USER_DONATIONS_PAGE_SIZE,
  });

  const totalPages = Math.max(1, Math.ceil(total / USER_DONATIONS_PAGE_SIZE));

  return {
    items: items.map((item) => ({
      id: item.id,
      orderId: item.orderId,
      amount: item.amount.toString(),
      status: item.status,
      createdAt: item.createdAt,
      paidAt: item.paidAt,
      program: item.program,
    })),
    total,
    page: Math.min(parsed.halaman, totalPages),
    totalPages,
    filter: parsed.status,
    search: parsed.q,
  };
}
