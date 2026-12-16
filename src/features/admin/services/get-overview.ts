import "server-only";
import {
  DistributionReportStatus,
  DonationStatus,
  FundType,
  LedgerEntryType,
  PrayerStatus,
  ProgramCategoryType,
  ProgramStatus,
  VerificationStatus,
  WebhookEventResult,
  WithdrawalStatus,
  type ZakatType,
} from "@prisma/client";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";
import { prisma } from "@/lib/db/prisma";
import { formatMoneyCents, toMoneyCents } from "@/lib/utils/money";

export interface DailyTrendPoint {
  dateKey: string;
  label: string;
  amount: string;
  count: number;
}

export interface DailyPaidDonationBucket {
  dateKey: string;
  totalAmount: string;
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
  adjustmentsSum?: string;
}

export interface StagnantProgramItem {
  id: string;
  title: string;
  createdAt: Date;
}

export interface PlatformKpiSummary {
  checkoutConversionRatePct: number;
  totalCheckouts30d: number;
  paidCheckouts30d: number;
  avgPaymentMinutes: number | null;
  medianPaymentMinutes: number | null;
  activeProgramsWithReportCount: number;
  activeProgramsWithReportPct: number;
  webhookAnomalyCount: number;
  stagnantPrograms: StagnantProgramItem[];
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
  kpis: PlatformKpiSummary;
}

export interface AdminOverviewRepository {
  getDonationPaidSummary: () => Promise<{ totalAmount: string; count: number }>;
  getZakatPaidSummary: () => Promise<{ totalAmount: string; count: number }>;
  getOperationalCounts: () => Promise<AdminOverviewData["counts"]>;
  getDailyPaidDonationBuckets?: (
    since: Date,
  ) => Promise<DailyPaidDonationBucket[]>;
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
      adjustmentsSum?: string;
    }>
  >;
  getPlatformKpis?: (since: Date, now: Date) => Promise<PlatformKpiSummary>;
}

const EMPTY_PLATFORM_KPIS: PlatformKpiSummary = {
  checkoutConversionRatePct: 0,
  totalCheckouts30d: 0,
  paidCheckouts30d: 0,
  avgPaymentMinutes: null,
  medianPaymentMinutes: null,
  activeProgramsWithReportCount: 0,
  activeProgramsWithReportPct: 0,
  webhookAnomalyCount: 0,
  stagnantPrograms: [],
};

export function computePlatformKpis(input: {
  totalCheckouts30d: number;
  paidCheckouts30d: number;
  paymentDurationsMs: number[];
  activeProgramsCount: number;
  activeProgramsWithReportCount: number;
  webhookAnomalyCount: number;
  stagnantPrograms: StagnantProgramItem[];
}): PlatformKpiSummary {
  const checkoutConversionRatePct =
    input.totalCheckouts30d > 0
      ? Math.round((input.paidCheckouts30d / input.totalCheckouts30d) * 1000) / 10
      : 0;

  const validMinutes = input.paymentDurationsMs
    .filter((ms) => Number.isFinite(ms) && ms >= 0)
    .map((ms) => ms / 60_000)
    .sort((a, b) => a - b);

  let avgPaymentMinutes: number | null = null;
  let medianPaymentMinutes: number | null = null;

  if (validMinutes.length > 0) {
    const sum = validMinutes.reduce((acc, val) => acc + val, 0);
    avgPaymentMinutes = Math.round((sum / validMinutes.length) * 10) / 10;
    const mid = Math.floor(validMinutes.length / 2);
    const rawMedian =
      validMinutes.length % 2 === 1
        ? validMinutes[mid]!
        : (validMinutes[mid - 1]! + validMinutes[mid]!) / 2;
    medianPaymentMinutes = Math.round(rawMedian * 10) / 10;
  }

  const activeProgramsWithReportPct =
    input.activeProgramsCount > 0
      ? Math.round(
          (input.activeProgramsWithReportCount / input.activeProgramsCount) * 1000,
        ) / 10
      : 0;

  return {
    checkoutConversionRatePct,
    totalCheckouts30d: input.totalCheckouts30d,
    paidCheckouts30d: input.paidCheckouts30d,
    avgPaymentMinutes,
    medianPaymentMinutes,
    activeProgramsWithReportCount: input.activeProgramsWithReportCount,
    activeProgramsWithReportPct,
    webhookAnomalyCount: input.webhookAnomalyCount,
    stagnantPrograms: input.stagnantPrograms,
  };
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

function createEmptyTrendBuckets(now: Date, days: number) {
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

  return buckets;
}

/** Bangun deret 30 hari donasi PAID dari hasil agregasi per hari kalender Asia/Jakarta. */
export function buildDailyDonationTrendFromBuckets(
  rows: DailyPaidDonationBucket[],
  now: Date = new Date(),
  days = 30,
): DailyTrendPoint[] {
  const buckets = createEmptyTrendBuckets(now, days);

  for (const row of rows) {
    const bucket = buckets.get(row.dateKey);
    if (!bucket) continue;
    bucket.cents += toMoneyCents(row.totalAmount);
    bucket.count += row.count;
  }

  return Array.from(buckets.entries()).map(([dateKey, bucket]) => ({
    dateKey,
    label: bucket.label,
    amount: formatMoneyCents(bucket.cents),
    count: bucket.count,
  }));
}

/** Bangun deret 30 hari donasi PAID per hari kalender Asia/Jakarta tanpa pembulatan float. */
export function buildDailyDonationTrend(
  rows: Array<{ amount: { toString(): string }; paidAt: Date | null; createdAt: Date }>,
  now: Date = new Date(),
  days = 30,
): DailyTrendPoint[] {
  const buckets = createEmptyTrendBuckets(now, days);

  for (const row of rows) {
    const refDate = row.paidAt ?? row.createdAt;
    const key = toJakartaDateKey(refDate);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.cents += toMoneyCents(row.amount.toString());
    bucket.count += 1;
  }

  return Array.from(buckets.entries()).map(([dateKey, bucket]) => ({
    dateKey,
    label: bucket.label,
    amount: formatMoneyCents(bucket.cents),
    count: bucket.count,
  }));
}

const defaultRepo: AdminOverviewRepository = {
  async getDonationPaidSummary() {
    const agg = await prisma.donation.aggregate({
      where: {
        status: DonationStatus.PAID,
        program: { category: { type: { not: ProgramCategoryType.ZAKAT } } },
      },
      _sum: { amount: true },
      _count: { _all: true },
    });
    return {
      totalAmount: agg._sum.amount?.toString() ?? "0",
      count: agg._count._all,
    };
  },
  async getZakatPaidSummary() {
    const [zakatAgg, zakatProgramAgg] = await Promise.all([
      prisma.zakatTransaction.aggregate({
        where: { status: DonationStatus.PAID },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.donation.aggregate({
        where: {
          status: DonationStatus.PAID,
          program: { category: { type: ProgramCategoryType.ZAKAT } },
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);
    const totalCents =
      toMoneyCents(zakatAgg._sum.amount?.toString() ?? "0") +
      toMoneyCents(zakatProgramAgg._sum.amount?.toString() ?? "0");
    return {
      totalAmount: formatMoneyCents(totalCents),
      count: zakatAgg._count._all + zakatProgramAgg._count._all,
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
  async getDailyPaidDonationBuckets(since) {
    const rows = await prisma.$queryRaw<
      Array<{ dateKey: string; totalAmount: string; count: number }>
    >`
      SELECT
        TO_CHAR((COALESCE(paid_at, created_at) AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS "dateKey",
        COALESCE(SUM(amount), 0)::text AS "totalAmount",
        COUNT(*)::int AS "count"
      FROM "donations"
      WHERE status::text = 'PAID'
        AND COALESCE(paid_at, created_at) >= ${since}
      GROUP BY 1
    `;
    return rows;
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
    const [programs, paidGrouped, adjustmentGrouped] = await Promise.all([
      prisma.program.findMany({
        select: {
          id: true,
          title: true,
          collectedAmount: true,
          category: { select: { type: true } },
        },
      }),
      prisma.donation.groupBy({
        by: ["programId"],
        where: { status: DonationStatus.PAID },
        _sum: { amount: true },
      }),
      prisma.financialLedger.groupBy({
        by: ["programId", "fundType"],
        where: {
          entryType: LedgerEntryType.ADJUSTMENT,
          programId: { not: null },
        },
        _sum: { amount: true },
      }),
    ]);

    const paidMap = new Map<string, string>(
      paidGrouped.map((row) => [
        row.programId,
        row._sum.amount?.toString() ?? "0",
      ]),
    );

    const adjMap = new Map<string, string>();
    for (const row of adjustmentGrouped) {
      if (!row.programId) continue;
      adjMap.set(
        `${row.programId}:${row.fundType}`,
        row._sum.amount?.toString() ?? "0",
      );
    }

    return programs.map((program) => {
      const expectedFundType =
        program.category.type === ProgramCategoryType.ZAKAT
          ? FundType.ZAKAT
          : FundType.DONATION;
      return {
        programId: program.id,
        title: program.title,
        collectedAmount: program.collectedAmount.toString(),
        paidDonationsSum: paidMap.get(program.id) ?? "0",
        adjustmentsSum: adjMap.get(`${program.id}:${expectedFundType}`) ?? "0",
      };
    });
  },
  async getPlatformKpis(since) {
    const [
      totalDonations30d,
      paidDonations30dRows,
      totalZakat30d,
      paidZakat30dRows,
      activeProgramsCount,
      activeProgramsWithReportCount,
      webhookAnomalyCount,
      stagnantPrograms,
    ] = await Promise.all([
      prisma.donation.count({ where: { createdAt: { gte: since } } }),
      prisma.donation.findMany({
        where: {
          createdAt: { gte: since },
          status: DonationStatus.PAID,
          paidAt: { not: null },
        },
        select: { createdAt: true, paidAt: true },
      }),
      prisma.zakatTransaction.count({ where: { createdAt: { gte: since } } }),
      prisma.zakatTransaction.findMany({
        where: {
          createdAt: { gte: since },
          status: DonationStatus.PAID,
          paidAt: { not: null },
        },
        select: { createdAt: true, paidAt: true },
      }),
      prisma.program.count({ where: { status: ProgramStatus.ACTIVE } }),
      prisma.program.count({
        where: {
          status: ProgramStatus.ACTIVE,
          distributionReports: {
            some: { status: DistributionReportStatus.PUBLISHED },
          },
        },
      }),
      prisma.paymentWebhookEvent.count({
        where: {
          result: {
            in: [WebhookEventResult.ANOMALY, WebhookEventResult.REJECTED],
          },
        },
      }),
      prisma.program.findMany({
        where: {
          status: ProgramStatus.ACTIVE,
          createdAt: { lt: since },
          donations: {
            none: {
              status: DonationStatus.PAID,
              OR: [{ paidAt: { gte: since } }, { createdAt: { gte: since } }],
            },
          },
          updates: {
            none: {
              isHidden: false,
              publishedAt: { gte: since },
            },
          },
        },
        orderBy: { createdAt: "asc" },
        take: 10,
        select: { id: true, title: true, createdAt: true },
      }),
    ]);

    const durationsMs = [...paidDonations30dRows, ...paidZakat30dRows]
      .filter((r): r is { createdAt: Date; paidAt: Date } => Boolean(r.paidAt))
      .map((r) => r.paidAt.getTime() - r.createdAt.getTime());

    return computePlatformKpis({
      totalCheckouts30d: totalDonations30d + totalZakat30d,
      paidCheckouts30d: paidDonations30dRows.length + paidZakat30dRows.length,
      paymentDurationsMs: durationsMs,
      activeProgramsCount,
      activeProgramsWithReportCount,
      webhookAnomalyCount,
      stagnantPrograms,
    });
  },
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
    dailyBuckets,
    paidRows,
    recentDonations,
    recentZakat,
    pendingPrograms,
    pendingOrganizers,
    pendingWithdrawals,
    comparisons,
    kpis,
  ] = await Promise.all([
    repo.getDonationPaidSummary(),
    repo.getZakatPaidSummary(),
    repo.getOperationalCounts(),
    repo.getDailyPaidDonationBuckets
      ? repo.getDailyPaidDonationBuckets(since)
      : Promise.resolve(null),
    repo.getDailyPaidDonationBuckets
      ? Promise.resolve([])
      : repo.findPaidDonationsSince(since),
    repo.findRecentDonations(5),
    repo.findRecentZakat(5),
    repo.findOldestPendingPrograms(5),
    repo.findOldestPendingOrganizers(5),
    repo.findOldestPendingWithdrawals(5),
    repo.getProgramPaidComparisons(),
    repo.getPlatformKpis
      ? repo.getPlatformKpis(since, now)
      : Promise.resolve(EMPTY_PLATFORM_KPIS),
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
      subLabel: ZAKAT_TYPE_LABELS[z.zakatType],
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

  const consistencyIssues = comparisons.filter((item) => {
    const paidCents = toMoneyCents(item.paidDonationsSum);
    const adjCents = toMoneyCents(item.adjustmentsSum ?? "0");
    const expectedCents = paidCents + adjCents > 0n ? paidCents + adjCents : 0n;
    return toMoneyCents(item.collectedAmount) !== expectedCents;
  });

  const dailyTrend = dailyBuckets
    ? buildDailyDonationTrendFromBuckets(dailyBuckets, now, 30)
    : buildDailyDonationTrend(paidRows, now, 30);

  return {
    donationsPaid,
    zakatPaid,
    counts,
    dailyTrend,
    recentTransactions,
    oldestReviewQueue,
    consistencyIssues,
    kpis,
  };
}
