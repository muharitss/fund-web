import "server-only";
import {
  DonationStatus,
  FundType,
  LedgerEntryType,
  WithdrawalStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { parseJakartaDateBoundary } from "@/lib/utils/format";
import { formatMoneyCents, toMoneyCents } from "@/lib/utils/money";
import {
  getDefaultJakartaMonthRange,
  periodicReportFilterSchema,
} from "@/lib/validations/admin-report";

export interface MonthlyCashflowRow {
  monthKey: string;
  inflow: string;
  adjustmentsAndRefunds: string;
  outflow: string;
  netChange: string;
}

export interface FundCashflowSummary {
  fundType: "DONATION" | "ZAKAT";
  openingBalance: string;
  inflow: string;
  adjustmentsAndRefunds: string;
  outflow: string;
  netChange: string;
  closingBalance: string;
  monthly: MonthlyCashflowRow[];
}

export interface ProgramFinanceRecap {
  programId: string;
  programTitle: string;
  categoryName: string;
  organizerName: string;
  paidDonations: string;
  paidDonationCount: number;
  withdrawalsPaid: string;
  distributionsRecorded: string;
  internalBalance: string;
}

export interface PeriodicFinanceReportData {
  dateFrom: string;
  dateTo: string;
  startUtc: Date;
  endUtc: Date;
  categoryId?: string;
  organizerId?: string;
  donationCashflow: FundCashflowSummary;
  zakatCashflow: FundCashflowSummary;
  programRecaps: ProgramFinanceRecap[];
  filterOptions: {
    categories: Array<{ id: string; name: string }>;
    organizers: Array<{ id: string; name: string }>;
  };
}

export interface LedgerEntryRecord {
  entryType: LedgerEntryType;
  fundType: FundType;
  amount: { toString(): string };
  programId: string | null;
  createdAt: Date;
}

export interface PeriodicReportRepository {
  findFilterOptions(): Promise<PeriodicFinanceReportData["filterOptions"]>;
  findMatchingPrograms(filters: {
    categoryId?: string;
    organizerId?: string;
  }): Promise<
    Array<{
      id: string;
      title: string;
      categoryName: string;
      organizerName: string;
    }>
  >;
  findLedgerEntries(filters: {
    endUtc: Date;
    programIds?: string[];
  }): Promise<LedgerEntryRecord[]>;
  findPeriodProgramMetrics(filters: {
    startUtc: Date;
    endUtc: Date;
    programIds: string[];
  }): Promise<{
    paidDonations: Map<string, { amount: string; count: number }>;
    withdrawalsPaid: Map<string, string>;
    distributionsRecorded: Map<string, string>;
    programBalances: Map<string, string>;
  }>;
}

const JAKARTA_MONTH_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
});

function toJakartaMonthKey(date: Date): string {
  return JAKARTA_MONTH_FORMATTER.format(date).slice(0, 7);
}

export function computeFundCashflowSummary(
  fundType: "DONATION" | "ZAKAT",
  entries: LedgerEntryRecord[],
  startUtc: Date,
  endUtc: Date,
): FundCashflowSummary {
  const targetFundType =
    fundType === "ZAKAT" ? FundType.ZAKAT : FundType.DONATION;
  const inflowType =
    fundType === "ZAKAT" ? LedgerEntryType.ZAKAT_IN : LedgerEntryType.DONATION_IN;

  let openingCents = 0n;
  let inflowCents = 0n;
  let adjustmentsAndRefundsCents = 0n;
  let outflowCents = 0n;

  const monthlyMap = new Map<
    string,
    { inflow: bigint; adj: bigint; outflow: bigint }
  >();

  for (const row of entries) {
    if (row.fundType !== targetFundType) continue;
    if (row.createdAt > endUtc) continue;

    const cents = toMoneyCents(row.amount.toString());
    if (row.createdAt < startUtc) {
      openingCents += cents;
      continue;
    }

    const monthKey = toJakartaMonthKey(row.createdAt);
    const bucket = monthlyMap.get(monthKey) ?? {
      inflow: 0n,
      adj: 0n,
      outflow: 0n,
    };

    if (row.entryType === inflowType) {
      inflowCents += cents;
      bucket.inflow += cents;
    } else if (row.entryType === LedgerEntryType.WITHDRAWAL_OUT) {
      outflowCents += cents;
      bucket.outflow += cents;
    } else if (
      row.entryType === LedgerEntryType.ADJUSTMENT ||
      row.entryType === LedgerEntryType.REFUND_OUT
    ) {
      adjustmentsAndRefundsCents += cents;
      bucket.adj += cents;
    }

    monthlyMap.set(monthKey, bucket);
  }

  const netChangeCents = inflowCents + adjustmentsAndRefundsCents + outflowCents;
  const closingCents = openingCents + netChangeCents;

  const monthly: MonthlyCashflowRow[] = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, bucket]) => ({
      monthKey,
      inflow: formatMoneyCents(bucket.inflow),
      adjustmentsAndRefunds: formatMoneyCents(bucket.adj),
      outflow: formatMoneyCents(bucket.outflow),
      netChange: formatMoneyCents(bucket.inflow + bucket.adj + bucket.outflow),
    }));

  return {
    fundType,
    openingBalance: formatMoneyCents(openingCents),
    inflow: formatMoneyCents(inflowCents),
    adjustmentsAndRefunds: formatMoneyCents(adjustmentsAndRefundsCents),
    outflow: formatMoneyCents(outflowCents),
    netChange: formatMoneyCents(netChangeCents),
    closingBalance: formatMoneyCents(closingCents),
    monthly,
  };
}

const defaultRepo: PeriodicReportRepository = {
  async findFilterOptions() {
    const [categories, organizers] = await Promise.all([
      prisma.programCategory.findMany({
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true },
      }),
      prisma.organizerProfile.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
    ]);
    return { categories, organizers };
  },
  async findMatchingPrograms({ categoryId, organizerId }) {
    const rows = await prisma.program.findMany({
      where: {
        ...(categoryId ? { categoryId } : {}),
        ...(organizerId ? { organizerId } : {}),
      },
      orderBy: { title: "asc" },
      select: {
        id: true,
        title: true,
        category: { select: { name: true } },
        organizer: { select: { name: true } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      categoryName: r.category.name,
      organizerName: r.organizer?.name ?? "Lembaga Pengelola",
    }));
  },
  async findLedgerEntries({ endUtc, programIds }) {
    if (programIds && programIds.length === 0) return [];
    return prisma.financialLedger.findMany({
      where: {
        createdAt: { lte: endUtc },
        fundType: { in: [FundType.DONATION, FundType.ZAKAT] },
        ...(programIds ? { programId: { in: programIds } } : {}),
      },
      orderBy: { createdAt: "asc" },
      select: {
        entryType: true,
        fundType: true,
        amount: true,
        programId: true,
        createdAt: true,
      },
    });
  },
  async findPeriodProgramMetrics({ startUtc, endUtc, programIds }) {
    if (programIds.length === 0) {
      return {
        paidDonations: new Map(),
        withdrawalsPaid: new Map(),
        distributionsRecorded: new Map(),
        programBalances: new Map(),
      };
    }

    const [donations, withdrawals, distributions, ledgerSums] = await Promise.all([
      prisma.donation.groupBy({
        by: ["programId"],
        where: {
          programId: { in: programIds },
          status: DonationStatus.PAID,
          OR: [
            { paidAt: { gte: startUtc, lte: endUtc } },
            { paidAt: null, createdAt: { gte: startUtc, lte: endUtc } },
          ],
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.withdrawal.groupBy({
        by: ["programId"],
        where: {
          programId: { in: programIds },
          status: WithdrawalStatus.PAID,
          paidAt: { gte: startUtc, lte: endUtc },
        },
        _sum: { amount: true },
      }),
      prisma.distribution.groupBy({
        by: ["programId"],
        where: {
          programId: { in: programIds },
          distributedAt: { gte: startUtc, lte: endUtc },
        },
        _sum: { amount: true },
      }),
      prisma.financialLedger.groupBy({
        by: ["programId"],
        where: {
          programId: { in: programIds },
          createdAt: { lte: endUtc },
        },
        _sum: { amount: true },
      }),
    ]);

    const paidDonations = new Map<string, { amount: string; count: number }>();
    for (const row of donations) {
      paidDonations.set(row.programId, {
        amount: row._sum.amount?.toString() ?? "0",
        count: row._count._all,
      });
    }

    const withdrawalsPaid = new Map<string, string>();
    for (const row of withdrawals) {
      withdrawalsPaid.set(row.programId, row._sum.amount?.toString() ?? "0");
    }

    const distributionsRecorded = new Map<string, string>();
    for (const row of distributions) {
      distributionsRecorded.set(row.programId, row._sum.amount?.toString() ?? "0");
    }

    const programBalances = new Map<string, string>();
    for (const row of ledgerSums) {
      if (!row.programId) continue;
      programBalances.set(row.programId, row._sum.amount?.toString() ?? "0");
    }

    return {
      paidDonations,
      withdrawalsPaid,
      distributionsRecorded,
      programBalances,
    };
  },
};

export async function getPeriodicFinanceReport(
  rawFilters: {
    dateFrom?: string;
    dateTo?: string;
    categoryId?: string;
    organizerId?: string;
  } = {},
  deps: { repo?: PeriodicReportRepository; now?: Date } = {},
): Promise<PeriodicFinanceReportData> {
  const defaults = getDefaultJakartaMonthRange(deps.now);
  const parsed = periodicReportFilterSchema.safeParse({
    dateFrom: rawFilters.dateFrom || defaults.dateFrom,
    dateTo: rawFilters.dateTo || defaults.dateTo,
    categoryId: rawFilters.categoryId || undefined,
    organizerId: rawFilters.organizerId || undefined,
  });

  const filters = parsed.success
    ? parsed.data
    : {
        dateFrom: defaults.dateFrom,
        dateTo: defaults.dateTo,
        categoryId: undefined,
        organizerId: undefined,
      };

  const startUtc = parseJakartaDateBoundary(filters.dateFrom, "start");
  const endUtc = parseJakartaDateBoundary(filters.dateTo, "end");
  const repo = deps.repo ?? defaultRepo;

  const hasProgramFilter = Boolean(filters.categoryId || filters.organizerId);

  const [filterOptions, programs] = await Promise.all([
    repo.findFilterOptions(),
    repo.findMatchingPrograms({
      categoryId: filters.categoryId,
      organizerId: filters.organizerId,
    }),
  ]);

  const programIds = programs.map((p) => p.id);

  const [ledgerEntries, programMetrics] = await Promise.all([
    repo.findLedgerEntries({
      endUtc,
      ...(hasProgramFilter ? { programIds } : {}),
    }),
    repo.findPeriodProgramMetrics({ startUtc, endUtc, programIds }),
  ]);

  const donationCashflow = computeFundCashflowSummary(
    "DONATION",
    ledgerEntries,
    startUtc,
    endUtc,
  );
  const zakatCashflow = computeFundCashflowSummary(
    "ZAKAT",
    ledgerEntries,
    startUtc,
    endUtc,
  );

  const programRecaps: ProgramFinanceRecap[] = programs.map((prog) => {
    const paid = programMetrics.paidDonations.get(prog.id);
    return {
      programId: prog.id,
      programTitle: prog.title,
      categoryName: prog.categoryName,
      organizerName: prog.organizerName,
      paidDonations: paid?.amount ?? "0",
      paidDonationCount: paid?.count ?? 0,
      withdrawalsPaid: programMetrics.withdrawalsPaid.get(prog.id) ?? "0",
      distributionsRecorded:
        programMetrics.distributionsRecorded.get(prog.id) ?? "0",
      internalBalance: programMetrics.programBalances.get(prog.id) ?? "0",
    };
  });

  return {
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    startUtc,
    endUtc,
    categoryId: filters.categoryId,
    organizerId: filters.organizerId,
    donationCashflow,
    zakatCashflow,
    programRecaps,
    filterOptions,
  };
}
