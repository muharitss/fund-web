import "server-only";
import {
  DistributionReportStatus,
  DonationStatus,
  FundType,
  LedgerEntryType,
  ProgramCategoryType,
  ZakatAsnaf,
} from "@prisma/client";
import { ZAKAT_ASNAF_INFO, ZAKAT_ASNAF_ORDER } from "@/config/zakat";
import { getSiteSettings, type SiteSettings } from "@/features/settings/services/get-site-settings";
import { prisma } from "@/lib/db/prisma";
import { formatMoneyCents, toMoneyCents } from "@/lib/utils/money";

export interface FundTransparencyBlock {
  fundType: FundType;
  collectedAmount: string;
  disbursedOrDistributedAmount: string;
  distributedAmount: string;
  recordedBalance: string;
}

export interface CategoryBreakdownItem {
  category: ProgramCategoryType;
  label: string;
  collectedAmount: string;
  transactionCount: number;
}

export interface PublicTransparencyReportItem {
  id: string;
  title: string;
  summary: string;
  totalDistributed: string;
  publishedAt: Date | null;
  isDemo: boolean;
  program: {
    slug: string;
    title: string;
  };
}

export interface AsnafBreakdownItem {
  asnaf: ZakatAsnaf;
  label: string;
  description: string;
  distributedAmount: string;
  percentage: number;
  beneficiaryCount: number;
}

export interface PublicTransparencyDTO {
  donationFund: FundTransparencyBlock;
  zakatFund: FundTransparencyBlock;
  fidyahKafaratFund: FundTransparencyBlock;
  zakatAsnafBreakdown: AsnafBreakdownItem[];
  categoryBreakdown: CategoryBreakdownItem[];
  recentReports: PublicTransparencyReportItem[];
  hasDemoTransactions: boolean;
  org: SiteSettings["org"];
  legalItems: SiteSettings["legal"]["items"];
}

export interface TransparencyRepository {
  getLedgerGrouped(): Promise<
    Array<{
      fundType: FundType;
      entryType: LedgerEntryType;
      amountSum: string;
    }>
  >;
  getPaidDonationsSummary(): Promise<
    Array<{
      categoryType: ProgramCategoryType;
      amount: string;
      isDemo: boolean;
    }>
  >;
  getPaidZakatSummary(): Promise<
    Array<{
      amount: string;
      isDemo: boolean;
    }>
  >;
  getDistributionsByFundType(): Promise<
    Array<{
      fundType: FundType;
      amountSum: string;
    }>
  >;
  getZakatDistributionsByAsnaf?(): Promise<
    Array<{
      zakatAsnaf: ZakatAsnaf | null;
      amountSum: string;
      beneficiarySum: number;
    }>
  >;
  getLatestPublishedReports(
    limit: number,
  ): Promise<PublicTransparencyReportItem[]>;
}

const prismaRepo: TransparencyRepository = {
  async getLedgerGrouped() {
    const rows = await prisma.financialLedger.groupBy({
      by: ["fundType", "entryType"],
      _sum: { amount: true },
    });
    return rows.map((row) => ({
      fundType: row.fundType,
      entryType: row.entryType,
      amountSum: row._sum.amount?.toString() ?? "0",
    }));
  },
  async getPaidDonationsSummary() {
    const rows = await prisma.donation.findMany({
      where: { status: DonationStatus.PAID },
      select: {
        amount: true,
        isDemo: true,
        program: { select: { category: { select: { type: true } } } },
      },
    });
    return rows.map((r) => ({
      categoryType: r.program.category.type,
      amount: r.amount.toString(),
      isDemo: r.isDemo,
    }));
  },
  async getPaidZakatSummary() {
    const rows = await prisma.zakatTransaction.findMany({
      where: { status: DonationStatus.PAID },
      select: { amount: true, isDemo: true },
    });
    return rows.map((r) => ({
      amount: r.amount.toString(),
      isDemo: r.isDemo,
    }));
  },
  async getDistributionsByFundType() {
    const rows = await prisma.distribution.groupBy({
      by: ["fundType"],
      _sum: { amount: true },
    });
    return rows.map((r) => ({
      fundType: r.fundType,
      amountSum: r._sum.amount?.toString() ?? "0",
    }));
  },
  async getZakatDistributionsByAsnaf() {
    const rows = await prisma.distribution.groupBy({
      by: ["zakatAsnaf"],
      where: { fundType: FundType.ZAKAT },
      _sum: { amount: true, beneficiaryCount: true },
    });
    return rows.map((r) => ({
      zakatAsnaf: r.zakatAsnaf,
      amountSum: r._sum.amount?.toString() ?? "0",
      beneficiarySum: r._sum.beneficiaryCount ?? 0,
    }));
  },
  async getLatestPublishedReports(limit) {
    const rows = await prisma.distributionReport.findMany({
      where: { status: DistributionReportStatus.PUBLISHED },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: limit,
      select: {
        id: true,
        title: true,
        summary: true,
        totalDistributed: true,
        publishedAt: true,
        isDemo: true,
        program: { select: { slug: true, title: true } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      summary: r.summary,
      totalDistributed: r.totalDistributed.toString(),
      publishedAt: r.publishedAt,
      isDemo: r.isDemo,
      program: r.program,
    }));
  },
};

const CATEGORY_ORDER: Array<{ type: ProgramCategoryType; label: string }> = [
  { type: ProgramCategoryType.AL_QURAN, label: "Al-Qur'an" },
  { type: ProgramCategoryType.SEDEKAH, label: "Sedekah" },
  { type: ProgramCategoryType.WAKAF, label: "Wakaf" },
  { type: ProgramCategoryType.ZAKAT, label: "Zakat" },
];

export function buildAsnafBreakdown(
  rows: Array<{
    zakatAsnaf: ZakatAsnaf | null;
    amountSum: string;
    beneficiarySum: number;
  }>,
): AsnafBreakdownItem[] {
  const byAsnaf = new Map<ZakatAsnaf, { cents: bigint; beneficiaries: number }>();
  let totalCents = 0n;

  for (const row of rows) {
    if (!row.zakatAsnaf) continue;
    const cents = toMoneyCents(row.amountSum);
    totalCents += cents;
    const prev = byAsnaf.get(row.zakatAsnaf) ?? { cents: 0n, beneficiaries: 0 };
    byAsnaf.set(row.zakatAsnaf, {
      cents: prev.cents + cents,
      beneficiaries: prev.beneficiaries + row.beneficiarySum,
    });
  }

  return ZAKAT_ASNAF_ORDER.map((asnaf) => {
    const entry = byAsnaf.get(asnaf) ?? { cents: 0n, beneficiaries: 0 };
    const percentage =
      totalCents > 0n
        ? Number(((entry.cents * 1000n) / totalCents)) / 10
        : 0;
    return {
      asnaf,
      label: ZAKAT_ASNAF_INFO[asnaf].label,
      description: ZAKAT_ASNAF_INFO[asnaf].description,
      distributedAmount: formatMoneyCents(entry.cents),
      percentage,
      beneficiaryCount: entry.beneficiaries,
    };
  });
}

export async function getZakatAsnafSummary(): Promise<AsnafBreakdownItem[]> {
  const rows = (await prismaRepo.getZakatDistributionsByAsnaf?.()) ?? [];
  return buildAsnafBreakdown(rows);
}

export async function getPublicTransparencySummary(
  deps: {
    repo?: TransparencyRepository;
    getSettings?: typeof getSiteSettings;
  } = {},
): Promise<PublicTransparencyDTO> {
  const repo = deps.repo ?? prismaRepo;
  const [
    ledgerRows,
    paidDonations,
    paidZakat,
    distributions,
    asnafRows,
    reports,
    settings,
  ] = await Promise.all([
    repo.getLedgerGrouped(),
    repo.getPaidDonationsSummary(),
    repo.getPaidZakatSummary(),
    repo.getDistributionsByFundType(),
    repo.getZakatDistributionsByAsnaf ? repo.getZakatDistributionsByAsnaf() : Promise.resolve([]),
    repo.getLatestPublishedReports(10),
    (deps.getSettings ?? getSiteSettings)(),
  ]);

  const computeFundBlock = (fundType: FundType): FundTransparencyBlock => {
    const rows = ledgerRows.filter((r) => r.fundType === fundType);
    const inflowType =
      fundType === FundType.ZAKAT
        ? LedgerEntryType.ZAKAT_IN
        : fundType === FundType.FIDYAH_KAFARAT
          ? LedgerEntryType.FIDYAH_KAFARAT_IN
          : LedgerEntryType.DONATION_IN;

    let inflowCents = 0n;
    let withdrawalOutCents = 0n;
    let balanceCents = 0n;

    for (const row of rows) {
      const cents = toMoneyCents(row.amountSum);
      balanceCents += cents;
      if (row.entryType === inflowType) {
        inflowCents += cents;
      } else if (row.entryType === LedgerEntryType.WITHDRAWAL_OUT) {
        withdrawalOutCents += cents < 0n ? -cents : cents;
      }
    }

    const distRow = distributions.find((d) => d.fundType === fundType);
    const distributedCents = toMoneyCents(distRow?.amountSum ?? "0");
    const disbursedOrDistributedCents =
      withdrawalOutCents > 0n ? withdrawalOutCents : distributedCents;

    return {
      fundType,
      collectedAmount: formatMoneyCents(inflowCents),
      disbursedOrDistributedAmount: formatMoneyCents(disbursedOrDistributedCents),
      distributedAmount: formatMoneyCents(distributedCents),
      recordedBalance: formatMoneyCents(balanceCents),
    };
  };

  const categoryTotals = new Map<
    ProgramCategoryType,
    { cents: bigint; count: number }
  >(
    CATEGORY_ORDER.map((c) => [c.type, { cents: 0n, count: 0 }]),
  );

  let hasDemoTransactions = reports.some((r) => r.isDemo);

  for (const donation of paidDonations) {
    if (donation.isDemo) hasDemoTransactions = true;
    const entry = categoryTotals.get(donation.categoryType);
    if (entry) {
      entry.cents += toMoneyCents(donation.amount);
      entry.count += 1;
    }
  }

  for (const zakat of paidZakat) {
    if (zakat.isDemo) hasDemoTransactions = true;
    const entry = categoryTotals.get(ProgramCategoryType.ZAKAT);
    if (entry) {
      entry.cents += toMoneyCents(zakat.amount);
      entry.count += 1;
    }
  }

  return {
    donationFund: computeFundBlock(FundType.DONATION),
    zakatFund: computeFundBlock(FundType.ZAKAT),
    fidyahKafaratFund: computeFundBlock(FundType.FIDYAH_KAFARAT),
    zakatAsnafBreakdown: buildAsnafBreakdown(asnafRows),
    categoryBreakdown: CATEGORY_ORDER.map(({ type, label }) => {
      const entry = categoryTotals.get(type) ?? { cents: 0n, count: 0 };
      return {
        category: type,
        label,
        collectedAmount: formatMoneyCents(entry.cents),
        transactionCount: entry.count,
      };
    }),
    recentReports: reports,
    hasDemoTransactions,
    org: settings.org,
    legalItems: settings.legal.items,
  };
}
