import type { PrismaClient } from "@prisma/client";
import type { ActiveZakatConfig } from "../../src/features/zakat/services/get-active-config";
import { daysAgo, isProductionEnv } from "./helpers";

export const DEMO_ZAKAT_CONFIG_ID = "demo_zakat_config_1";
export const DEMO_ZAKAT_SOURCE_NOTE =
  "CONTOH DEMO — wajib diganti dengan nilai resmi dari lembaga/sumber rujukan sebelum production";

export function buildDemoZakatConfigData(anchor: Date, createdById: string | null) {
  return {
    id: DEMO_ZAKAT_CONFIG_ID,
    effectiveFrom: daysAgo(anchor, 90),
    goldPricePerGram: "1500000.00",
    nisabGoldGrams: "85.0000",
    nisabIncomeMonthly: "10625000.00",
    nisabMaal: "127500000.00",
    rateIncome: "0.02500",
    rateMaal: "0.02500",
    fitrahAmountPerPerson: "45000.00",
    fitrahRiceKgPerPerson: "2.500",
    hijriYear: 1447,
    sourceNote: DEMO_ZAKAT_SOURCE_NOTE,
    createdById,
  };
}

export async function seedZakatConfig(
  prisma: PrismaClient,
  anchor: Date,
  adminId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ActiveZakatConfig | null> {
  if (isProductionEnv(env)) {
    return null;
  }

  const data = buildDemoZakatConfigData(anchor, adminId);
  const existingActiveOther = await prisma.zakatCalculationConfig.findFirst({
    where: { isActive: true, id: { not: DEMO_ZAKAT_CONFIG_ID } },
    select: { id: true },
  });

  const saved = await prisma.zakatCalculationConfig.upsert({
    where: { id: DEMO_ZAKAT_CONFIG_ID },
    update: {
      ...data,
      isActive: existingActiveOther ? false : true,
    },
    create: {
      ...data,
      isActive: existingActiveOther ? false : true,
    },
  });

  return {
    id: saved.id,
    isActive: saved.isActive,
    effectiveFrom: saved.effectiveFrom.toISOString(),
    goldPricePerGram: saved.goldPricePerGram.toString(),
    silverPricePerGram: saved.silverPricePerGram.toString(),
    nisabGoldGrams: saved.nisabGoldGrams.toString(),
    nisabSilverGrams: saved.nisabSilverGrams.toString(),
    nisabIncomeMonthly: saved.nisabIncomeMonthly.toString(),
    nisabMaal: saved.nisabMaal.toString(),
    nisabAgricultureKg: saved.nisabAgricultureKg.toString(),
    agricultureCommodityPricePerKg:
      saved.agricultureCommodityPricePerKg.toString(),
    rateIncome: saved.rateIncome.toString(),
    rateMaal: saved.rateMaal.toString(),
    rateAgricultureRain: saved.rateAgricultureRain.toString(),
    rateAgricultureIrrigated: saved.rateAgricultureIrrigated.toString(),
    fitrahAmountPerPerson: saved.fitrahAmountPerPerson.toString(),
    fitrahRiceKgPerPerson: saved.fitrahRiceKgPerPerson?.toString() ?? null,
    fidyahAmountPerDay: saved.fidyahAmountPerDay.toString(),
    kafaratMealUnitAmount: saved.kafaratMealUnitAmount.toString(),
    hijriYear: saved.hijriYear,
    sourceNote: saved.sourceNote,
    createdById: saved.createdById,
    createdAt: saved.createdAt.toISOString(),
  };
}
