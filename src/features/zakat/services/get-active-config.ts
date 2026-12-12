import "server-only";
import { prisma } from "@/lib/db/prisma";

export interface ActiveZakatConfig {
  id: string;
  isActive: boolean;
  effectiveFrom: string;
  goldPricePerGram: string;
  nisabGoldGrams: string;
  nisabIncomeMonthly: string;
  nisabMaal: string;
  rateIncome: string;
  rateMaal: string;
  fitrahAmountPerPerson: string;
  fitrahRiceKgPerPerson: string | null;
  hijriYear: number | null;
  sourceNote: string;
  createdById: string | null;
  createdAt: string;
}

export interface ZakatConfigRow {
  id: string;
  isActive: boolean;
  effectiveFrom: Date;
  goldPricePerGram: { toString(): string };
  nisabGoldGrams: { toString(): string };
  nisabIncomeMonthly: { toString(): string };
  nisabMaal: { toString(): string };
  rateIncome: { toString(): string };
  rateMaal: { toString(): string };
  fitrahAmountPerPerson: { toString(): string };
  fitrahRiceKgPerPerson: { toString(): string } | null;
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
  nisabGoldGrams: true,
  nisabIncomeMonthly: true,
  nisabMaal: true,
  rateIncome: true,
  rateMaal: true,
  fitrahAmountPerPerson: true,
  fitrahRiceKgPerPerson: true,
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
    nisabGoldGrams: row.nisabGoldGrams.toString(),
    nisabIncomeMonthly: row.nisabIncomeMonthly.toString(),
    nisabMaal: row.nisabMaal.toString(),
    rateIncome: row.rateIncome.toString(),
    rateMaal: row.rateMaal.toString(),
    fitrahAmountPerPerson: row.fitrahAmountPerPerson.toString(),
    fitrahRiceKgPerPerson: row.fitrahRiceKgPerPerson
      ? row.fitrahRiceKgPerPerson.toString()
      : null,
    hijriYear: row.hijriYear,
    sourceNote: row.sourceNote,
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getActiveZakatConfig(
  repo: ZakatConfigReadRepository = prismaRepo,
): Promise<ActiveZakatConfig | null> {
  const row = await repo.findActive();
  return row ? mapZakatConfigRow(row) : null;
}

export async function listZakatConfigHistory(
  limit = 20,
  repo: ZakatConfigReadRepository = prismaRepo,
): Promise<ActiveZakatConfig[]> {
  const rows = await repo.findHistory(limit);
  return rows.map(mapZakatConfigRow);
}
