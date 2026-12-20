import "server-only";
import {
  ceilDecimalToRupiah,
  multiplyDecimals,
} from "@/features/zakat/calculators/decimal-math";
import {
  fetchLiveGoldPrice,
  type LiveGoldPriceInfo,
} from "@/features/zakat/services/gold-price";
import { prisma } from "@/lib/db/prisma";

export interface ActiveZakatConfig {
  id: string;
  isActive: boolean;
  effectiveFrom: string;
  goldPricePerGram: string;
  silverPricePerGram: string;
  nisabGoldGrams: string;
  nisabSilverGrams: string;
  nisabIncomeMonthly: string;
  nisabMaal: string;
  nisabAgricultureKg: string;
  agricultureCommodityPricePerKg: string;
  rateIncome: string;
  rateMaal: string;
  rateAgricultureRain: string;
  rateAgricultureIrrigated: string;
  fitrahAmountPerPerson: string;
  fitrahRiceKgPerPerson: string | null;
  fidyahAmountPerDay: string;
  kafaratMealUnitAmount: string;
  hijriYear: number | null;
  sourceNote: string;
  createdById: string | null;
  createdAt: string;
  goldPriceSource?: "LIVE_API" | "CONFIG";
  liveGoldPrice?: LiveGoldPriceInfo | null;
}

export interface ZakatConfigRow {
  id: string;
  isActive: boolean;
  effectiveFrom: Date;
  goldPricePerGram: { toString(): string };
  silverPricePerGram?: { toString(): string };
  nisabGoldGrams: { toString(): string };
  nisabSilverGrams?: { toString(): string };
  nisabIncomeMonthly: { toString(): string };
  nisabMaal: { toString(): string };
  nisabAgricultureKg?: { toString(): string };
  agricultureCommodityPricePerKg?: { toString(): string };
  rateIncome: { toString(): string };
  rateMaal: { toString(): string };
  rateAgricultureRain?: { toString(): string };
  rateAgricultureIrrigated?: { toString(): string };
  fitrahAmountPerPerson: { toString(): string };
  fitrahRiceKgPerPerson: { toString(): string } | null;
  fidyahAmountPerDay?: { toString(): string };
  kafaratMealUnitAmount?: { toString(): string };
  hijriYear: number | null;
  sourceNote: string;
  createdById: string | null;
  createdAt: Date;
}

export interface ZakatConfigReadRepository {
  findActive(): Promise<ZakatConfigRow | null>;
  findHistory(limit: number): Promise<ZakatConfigRow[]>;
}

const CONFIG_SELECT = {
  id: true,
  isActive: true,
  effectiveFrom: true,
  goldPricePerGram: true,
  silverPricePerGram: true,
  nisabGoldGrams: true,
  nisabSilverGrams: true,
  nisabIncomeMonthly: true,
  nisabMaal: true,
  nisabAgricultureKg: true,
  agricultureCommodityPricePerKg: true,
  rateIncome: true,
  rateMaal: true,
  rateAgricultureRain: true,
  rateAgricultureIrrigated: true,
  fitrahAmountPerPerson: true,
  fitrahRiceKgPerPerson: true,
  fidyahAmountPerDay: true,
  kafaratMealUnitAmount: true,
  hijriYear: true,
  sourceNote: true,
  createdById: true,
  createdAt: true,
} as const;

const prismaRepo: ZakatConfigReadRepository = {
  findActive: () =>
    prisma.zakatCalculationConfig.findFirst({
      where: { isActive: true },
      orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
      select: CONFIG_SELECT,
    }),
  findHistory: (limit) =>
    prisma.zakatCalculationConfig.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: limit,
      select: CONFIG_SELECT,
    }),
};

export function mapZakatConfigRow(row: ZakatConfigRow): ActiveZakatConfig {
  return {
    id: row.id,
    isActive: row.isActive,
    effectiveFrom: row.effectiveFrom.toISOString(),
    goldPricePerGram: row.goldPricePerGram.toString(),
    silverPricePerGram: row.silverPricePerGram?.toString() ?? "15000",
    nisabGoldGrams: row.nisabGoldGrams.toString(),
    nisabSilverGrams: row.nisabSilverGrams?.toString() ?? "595",
    nisabIncomeMonthly: row.nisabIncomeMonthly.toString(),
    nisabMaal: row.nisabMaal.toString(),
    nisabAgricultureKg: row.nisabAgricultureKg?.toString() ?? "653",
    agricultureCommodityPricePerKg:
      row.agricultureCommodityPricePerKg?.toString() ?? "7000",
    rateIncome: row.rateIncome.toString(),
    rateMaal: row.rateMaal.toString(),
    rateAgricultureRain: row.rateAgricultureRain?.toString() ?? "0.10000",
    rateAgricultureIrrigated:
      row.rateAgricultureIrrigated?.toString() ?? "0.05000",
    fitrahAmountPerPerson: row.fitrahAmountPerPerson.toString(),
    fitrahRiceKgPerPerson: row.fitrahRiceKgPerPerson
      ? row.fitrahRiceKgPerPerson.toString()
      : null,
    fidyahAmountPerDay: row.fidyahAmountPerDay?.toString() ?? "45000",
    kafaratMealUnitAmount: row.kafaratMealUnitAmount?.toString() ?? "30000",
    hijriYear: row.hijriYear,
    sourceNote: row.sourceNote,
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
  };
}

export function applyLiveGoldPrice(
  config: ActiveZakatConfig,
  liveGold: LiveGoldPriceInfo | null,
): ActiveZakatConfig {
  if (!liveGold) {
    return {
      ...config,
      goldPriceSource: "CONFIG",
      liveGoldPrice: null,
    };
  }

  const goldPriceStr = String(liveGold.pricePerGram);
  const nisabMaalInt = ceilDecimalToRupiah(
    multiplyDecimals(goldPriceStr, config.nisabGoldGrams),
  );
  const nisabMonthlyInt = Number((BigInt(nisabMaalInt) + 6n) / 12n);

  return {
    ...config,
    goldPricePerGram: `${liveGold.pricePerGram}.00`,
    nisabMaal: `${nisabMaalInt}.00`,
    nisabIncomeMonthly: `${nisabMonthlyInt}.00`,
    goldPriceSource: "LIVE_API",
    liveGoldPrice: liveGold,
  };
}

export interface GetActiveZakatConfigOptions {
  includeLiveGoldPrice?: boolean;
  fetchGoldPrice?: () => Promise<LiveGoldPriceInfo | null>;
}

export async function getActiveZakatConfig(
  repo: ZakatConfigReadRepository = prismaRepo,
  options?: GetActiveZakatConfigOptions,
): Promise<ActiveZakatConfig | null> {
  const row = await repo.findActive();
  if (!row) return null;

  const baseConfig = mapZakatConfigRow(row);
  const shouldUseLive =
    options?.includeLiveGoldPrice ?? process.env.VITEST !== "true";
  if (!shouldUseLive) {
    return {
      ...baseConfig,
      goldPriceSource: "CONFIG",
      liveGoldPrice: null,
    };
  }

  const liveGold = await (options?.fetchGoldPrice ?? fetchLiveGoldPrice)();
  return applyLiveGoldPrice(baseConfig, liveGold);
}

export async function listZakatConfigHistory(
  limit = 20,
  repo: ZakatConfigReadRepository = prismaRepo,
): Promise<ActiveZakatConfig[]> {
  const rows = await repo.findHistory(limit);
  return rows.map(mapZakatConfigRow);
}
