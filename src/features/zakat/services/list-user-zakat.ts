import "server-only";
import { DonationStatus, type Prisma, ZakatType } from "@prisma/client";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";
import { prisma } from "@/lib/db/prisma";
import {
  donationHistoryQuerySchema,
  type DonationHistoryQuery,
  type DonationHistoryStatusFilter,
} from "@/lib/validations/donation";

export const USER_ZAKAT_PAGE_SIZE = 10;

export interface UserZakatListItem {
  id: string;
  orderId: string;
  zakatType: ZakatType;
  amount: string;
  status: DonationStatus;
  createdAt: Date;
  paidAt: Date | null;
}

export interface UserZakatListResult {
  items: UserZakatListItem[];
  total: number;
  page: number;
  totalPages: number;
  filter: DonationHistoryStatusFilter;
  paidTotal: string;
  search?: string;
}

export interface ListUserZakatRepository {
  countAndFind(input: {
    userId: string;
    statuses?: DonationStatus[];
    search?: string;
    skip: number;
    take: number;
  }): Promise<{
    total: number;
    paidTotal: string;
    items: Array<{
      id: string;
      orderId: string;
      zakatType: ZakatType;
      amount: { toString(): string };
      status: DonationStatus;
      createdAt: Date;
      paidAt: Date | null;
    }>;
  }>;
}

function findMatchingZakatTypes(search: string): ZakatType[] {
  const needle = search.toLowerCase();
  return (Object.entries(ZAKAT_TYPE_LABELS) as Array<[ZakatType, string]>)
    .filter(([, label]) => label.toLowerCase().includes(needle))
    .map(([type]) => type);
}

const prismaRepo: ListUserZakatRepository = {
  async countAndFind({ userId, statuses, search, skip, take }) {
    const matchingTypes = search ? findMatchingZakatTypes(search) : [];
    const where: Prisma.ZakatTransactionWhereInput = {
      userId,
      ...(statuses ? { status: { in: statuses } } : {}),
      ...(search
        ? {
            OR: [
              { orderId: { contains: search, mode: "insensitive" } },
              ...(matchingTypes.length > 0
                ? [{ zakatType: { in: matchingTypes } }]
                : []),
            ],
          }
        : {}),
    };

    const [total, aggregatePaid] = await prisma.$transaction([
      prisma.zakatTransaction.count({ where }),
      prisma.zakatTransaction.aggregate({
        where: { userId, status: DonationStatus.PAID },
        _sum: { amount: true },
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / take));
    const safeSkip = Math.min(skip, (totalPages - 1) * take);

    const items =
      total === 0
        ? []
        : await prisma.zakatTransaction.findMany({
            where,
            orderBy: { createdAt: "desc" },
            skip: safeSkip,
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
          });

    return {
      total,
      paidTotal: aggregatePaid._sum.amount?.toString() ?? "0",
      items,
    };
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

export async function listUserZakat(
  userId: string,
  rawQuery: Record<string, string | string[] | undefined>,
  repo: ListUserZakatRepository = prismaRepo,
): Promise<UserZakatListResult> {
  const parsed: DonationHistoryQuery = donationHistoryQuerySchema.parse({
    status: Array.isArray(rawQuery.status) ? rawQuery.status[0] : rawQuery.status,
    halaman: Array.isArray(rawQuery.halaman)
      ? rawQuery.halaman[0]
      : rawQuery.halaman,
    q: Array.isArray(rawQuery.q) ? rawQuery.q[0] : rawQuery.q,
  });

  const statuses = mapStatusFilter(parsed.status);
  const skip = (parsed.halaman - 1) * USER_ZAKAT_PAGE_SIZE;

  const { total, paidTotal, items } = await repo.countAndFind({
    userId,
    statuses,
    search: parsed.q,
    skip,
    take: USER_ZAKAT_PAGE_SIZE,
  });

  const totalPages = Math.max(1, Math.ceil(total / USER_ZAKAT_PAGE_SIZE));

  return {
    items: items.map((item) => ({
      id: item.id,
      orderId: item.orderId,
      zakatType: item.zakatType,
      amount: item.amount.toString(),
      status: item.status,
      createdAt: item.createdAt,
      paidAt: item.paidAt,
    })),
    total,
    page: Math.min(parsed.halaman, totalPages),
    totalPages,
    filter: parsed.status,
    paidTotal,
    search: parsed.q,
  };
}
