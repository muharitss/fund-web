import "server-only";
import {
  DonationStatus,
  PrayerStatus,
  ProgramStatus,
  VerificationStatus,
  WithdrawalStatus,
  ZakatType,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface DailyTrendPoint {
  dateKey: string;
  label: string;
  amount: string;
  count: number;
}

export interface OverviewRecentTransaction {
  id: string;
  kind: "DONATION" | "ZAKAT";
  orderId: string;
  actorName: string;
  amount: string;
  status: DonationStatus;
  subLabel: string;
  createdAt: Date;
}

export interface OverviewQueueItem {
  id: string;
  kind: "PROGRAM" | "ORGANIZER" | "WITHDRAWAL";
  title: string;
  subtitle: string;
  href: string;
  createdAt: Date;
}

export interface OverviewConsistencyIssue {
  programId: string;
  title: string;
  collectedAmount: string;
  paidDonationsSum: string;
}

export interface AdminOverviewData {
  donationsPaid: { totalAmount: string; count: number };
  zakatPaid: { totalAmount: string; count: number };
  counts: {
    activePrograms: number;
    pendingPrograms: number;
    pendingOrganizers: number;
    pendingWithdrawals: number;
    pendingPrayers: number;
  };
  dailyTrend: DailyTrendPoint[];
  recentTransactions: OverviewRecentTransaction[];
  oldestReviewQueue: OverviewQueueItem[];
  consistencyIssues: OverviewConsistencyIssue[];
}

export interface AdminOverviewRepository {
  getDonationPaidSummary: () => Promise<{ totalAmount: string; count: number }>;
  getZakatPaidSummary: () => Promise<{ totalAmount: string; count: number }>;
  getOperationalCounts: () => Promise<AdminOverviewData["counts"]>;
  findPaidDonationsSince: (
    since: Date,
  ) => Promise<Array<{ amount: { toString(): string }; paidAt: Date | null; createdAt: Date }>>;
  findRecentDonations: (limit: number) => Promise<
    Array<{
      id: string;
      orderId: string;
      donorName: string;
      isAnonymous: boolean;
      amount: { toString(): string };
      status: DonationStatus;
      createdAt: Date;
      program: { title: string };
    }>
  >;
  findRecentZakat: (limit: number) => Promise<
    Array<{
      id: string;
      orderId: string;
      muzakkiName: string;
      isAnonymous: boolean;
      zakatType: ZakatType;
      amount: { toString(): string };
      status: DonationStatus;
      createdAt: Date;
    }>
  >;
  findOldestPendingPrograms: (
    limit: number,
  ) => Promise<Array<{ id: string; title: string; createdAt: Date }>>;
  findOldestPendingOrganizers: (
    limit: number,
  ) => Promise<Array<{ id: string; name: string; updatedAt: Date }>>;
  findOldestPendingWithdrawals: (
    limit: number,
  ) => Promise<
    Array<{
      id: string;
      amount: { toString(): string };
      createdAt: Date;
      program: { title: string };
    }>
  >;
  getProgramPaidComparisons: () => Promise<
    Array<{
      programId: string;
      title: string;
      collectedAmount: string;
      paidDonationsSum: string;
    }>
  >;
}

const JAKARTA_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const JAKARTA_LABEL_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "2-digit",
  month: "short",
});

function toJakartaDateKey(date: Date): string {
  return JAKARTA_DATE_FORMATTER.format(date);
}

/** Bangun deret 30 hari donasi PAID per hari kalender Asia/Jakarta tanpa pembulatan float. */
export function buildDailyDonationTrend(
  rows: Array<{ amount: { toString(): string }; paidAt: Date | null; createdAt: Date }>,
  now: Date = new Date(),
  days = 30,
): DailyTrendPoint[] {
  const buckets = new Map<string, { cents: bigint; count: number; label: string }>();

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = new Date(now.getTime() - offset * 86_400_000);
    const key = toJakartaDateKey(day);
    buckets.set(key, {
      cents: 0n,
      count: 0,
      label: JAKARTA_LABEL_FORMATTER.format(day),
    });
  }

  for (const row of rows) {
    const refDate = row.paidAt ?? row.createdAt;
    const key = toJakartaDateKey(refDate);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.cents += toCents(row.amount.toString());
    bucket.count += 1;
  }

  return Array.from(buckets.entries()).map(([dateKey, bucket]) => ({
    dateKey,
    label: bucket.label,
    amount: fromCents(bucket.cents),
    count: bucket.count,
  }));
}

function toCents(raw: string): bigint {
  const trimmed = raw.trim();
  if (!trimmed) return 0n;
  const negative = trimmed.startsWith("-");
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [intPart = "0", decPart = ""] = unsigned.split(".");
  const normalizedDec = decPart.padEnd(2, "0").slice(0, 2);
  const value = BigInt(`${intPart.replace(/\D/g, "") || "0"}${normalizedDec}`);
  return negative ? -value : value;
}

function fromCents(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const intPart = abs / 100n;
  const decPart = abs % 100n;
  const base = decPart === 0n ? intPart.toString() : `${intPart}.${decPart.toString().padStart(2, "0")}`;
  return negative ? `-${base}` : base;
}

const defaultRepo: AdminOverviewRepository = {
  async getDonationPaidSummary() {
    const agg = await prisma.donation.aggregate({
      where: { status: DonationStatus.PAID },
      _sum: { amount: true },
      _count: { _all: true },
    });
    return {
      totalAmount: agg._sum.amount?.toString() ?? "0",
      count: agg._count._all,
    };
  },
  async getZakatPaidSummary() {
    const agg = await prisma.zakatTransaction.aggregate({
      where: { status: DonationStatus.PAID },
      _sum: { amount: true },
      _count: { _all: true },
    });
    return {
      totalAmount: agg._sum.amount?.toString() ?? "0",
      count: agg._count._all,
    };
  },
  async getOperationalCounts() {
    const [
      activePrograms,
      pendingPrograms,
      pendingOrganizers,
      pendingWithdrawals,
      pendingPrayers,
    ] = await Promise.all([
      prisma.program.count({ where: { status: ProgramStatus.ACTIVE } }),
      prisma.program.count({ where: { status: ProgramStatus.PENDING } }),
      prisma.organizerProfile.count({
        where: { verificationStatus: VerificationStatus.SUBMITTED },
      }),
      prisma.withdrawal.count({ where: { status: WithdrawalStatus.PENDING } }),
      prisma.donationPrayer.count({
        where: {
          status: PrayerStatus.PENDING,
          donation: { status: DonationStatus.PAID },
        },
      }),
    ]);
    return {
      activePrograms,
      pendingPrograms,
      pendingOrganizers,
      pendingWithdrawals,
      pendingPrayers,
    };
  },
  findPaidDonationsSince: (since) =>
    prisma.donation.findMany({
      where: {
        status: DonationStatus.PAID,
        OR: [{ paidAt: { gte: since } }, { paidAt: null, createdAt: { gte: since } }],
      },
      select: { amount: true, paidAt: true, createdAt: true },
    }),
  findRecentDonations: (limit) =>
    prisma.donation.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        orderId: true,
        donorName: true,
        isAnonymous: true,
        amount: true,
        status: true,
        createdAt: true,
        program: { select: { title: true } },
      },
    }),
  findRecentZakat: (limit) =>
    prisma.zakatTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        orderId: true,
        muzakkiName: true,
        isAnonymous: true,
        zakatType: true,
        amount: true,
        status: true,
        createdAt: true,
      },
    }),
  findOldestPendingPrograms: (limit) =>
    prisma.program.findMany({
      where: { status: ProgramStatus.PENDING },
      orderBy: { createdAt: "asc" },
      take: limit,
      select: { id: true, title: true, createdAt: true },
    }),
  findOldestPendingOrganizers: (limit) =>
    prisma.organizerProfile.findMany({
      where: { verificationStatus: VerificationStatus.SUBMITTED },
      orderBy: { updatedAt: "asc" },
      take: limit,
      select: { id: true, name: true, updatedAt: true },
    }),
  findOldestPendingWithdrawals: (limit) =>
    prisma.withdrawal.findMany({
      where: { status: WithdrawalStatus.PENDING },
      orderBy: { createdAt: "asc" },
      take: limit,
      select: {
        id: true,
        amount: true,
        createdAt: true,
        program: { select: { title: true } },
      },
    }),
  async getProgramPaidComparisons() {
    const [programs, paidGrouped] = await Promise.all([
      prisma.program.findMany({
        select: { id: true, title: true, collectedAmount: true },
      }),
      prisma.donation.groupBy({
        by: ["programId"],
        where: { status: DonationStatus.PAID },
        _sum: { amount: true },
      }),
    ]);

    const paidMap = new Map<string, string>(
      paidGrouped.map((row) => [
        row.programId,
        row._sum.amount?.toString() ?? "0",
      ]),
    );

    return programs.map((program) => ({
      programId: program.id,
      title: program.title,
      collectedAmount: program.collectedAmount.toString(),
      paidDonationsSum: paidMap.get(program.id) ?? "0",
    }));
  },
};

const ZAKAT_TYPE_LABEL: Record<ZakatType, string> = {
  INCOME: "Zakat Penghasilan",
  MAAL: "Zakat Maal",
  FITRAH: "Zakat Fitrah",
};

export async function getAdminOverview(
  options: { repo?: AdminOverviewRepository; now?: Date } = {},
): Promise<AdminOverviewData> {
  const repo = options.repo ?? defaultRepo;
  const now = options.now ?? new Date();
  const since = new Date(now.getTime() - 30 * 86_400_000);

  const [
    donationsPaid,
    zakatPaid,
    counts,
    paidRows,
    recentDonations,
    recentZakat,
    pendingPrograms,
    pendingOrganizers,
    pendingWithdrawals,
    comparisons,
  ] = await Promise.all([
    repo.getDonationPaidSummary(),
    repo.getZakatPaidSummary(),
    repo.getOperationalCounts(),
    repo.findPaidDonationsSince(since),
    repo.findRecentDonations(5),
    repo.findRecentZakat(5),
    repo.findOldestPendingPrograms(5),
    repo.findOldestPendingOrganizers(5),
    repo.findOldestPendingWithdrawals(5),
    repo.getProgramPaidComparisons(),
  ]);

  const recentTransactions: OverviewRecentTransaction[] = [
    ...recentDonations.map((d) => ({
      id: d.id,
      kind: "DONATION" as const,
      orderId: d.orderId,
      actorName: d.isAnonymous ? `${d.donorName} (Anonim)` : d.donorName,
      amount: d.amount.toString(),
      status: d.status,
      subLabel: d.program.title,
      createdAt: d.createdAt,
    })),
    ...recentZakat.map((z) => ({
      id: z.id,
      kind: "ZAKAT" as const,
      orderId: z.orderId,
      actorName: z.isAnonymous ? `${z.muzakkiName} (Anonim)` : z.muzakkiName,
      amount: z.amount.toString(),
      status: z.status,
      subLabel: ZAKAT_TYPE_LABEL[z.zakatType],
      createdAt: z.createdAt,
    })),
  ]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 5);

  const oldestReviewQueue: OverviewQueueItem[] = [
    ...pendingPrograms.map((p) => ({
      id: p.id,
      kind: "PROGRAM" as const,
      title: p.title,
      subtitle: "Program menunggu review",
      href: `/admin/program/${p.id}`,
      createdAt: p.createdAt,
    })),
    ...pendingOrganizers.map((o) => ({
      id: o.id,
      kind: "ORGANIZER" as const,
      title: o.name,
      subtitle: "Organizer menunggu verifikasi",
      href: `/admin/organizer/${o.id}`,
      createdAt: o.updatedAt,
    })),
    ...pendingWithdrawals.map((w) => ({
      id: w.id,
      kind: "WITHDRAWAL" as const,
      title: w.program.title,
      subtitle: `Pencairan Rp ${w.amount.toString()}`,
      href: `/admin/pencairan/${w.id}`,
      createdAt: w.createdAt,
    })),
  ]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .slice(0, 5);

  const consistencyIssues = comparisons.filter(
    (item) => toCents(item.collectedAmount) !== toCents(item.paidDonationsSum),
  );

  return {
    donationsPaid,
    zakatPaid,
    counts,
    dailyTrend: buildDailyDonationTrend(paidRows, now, 30),
    recentTransactions,
    oldestReviewQueue,
    consistencyIssues,
  };
}
