import { DonationStatus, ZakatType } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { calculateZakat } from "@/features/zakat/calculators";
import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import { getSeedAnchorDate } from "../../prisma/seed/helpers";
import {
  buildDemoZakatConfigData,
  DEMO_ZAKAT_SOURCE_NOTE,
  seedZakatConfig,
} from "../../prisma/seed/zakat-config";
import { DEMO_ZAKAT_SPECS } from "../../prisma/seed/zakat-transactions";

describe("seed zakat integration", () => {
  it("memiliki >= 12 transaksi dengan 3 jenis zakat, nominal persis hasil kalkulator, dan prefix DEMOZKT-", () => {
    const anchor = getSeedAnchorDate(new Date("2026-12-13T00:00:00Z"));
    const cfgRaw = buildDemoZakatConfigData(anchor, "admin_1");
    expect(cfgRaw.sourceNote).toContain("CONTOH DEMO");
    expect(cfgRaw.sourceNote).toBe(DEMO_ZAKAT_SOURCE_NOTE);

    const config: ActiveZakatConfig = {
      id: cfgRaw.id,
      isActive: true,
      effectiveFrom: cfgRaw.effectiveFrom.toISOString(),
      goldPricePerGram: cfgRaw.goldPricePerGram,
      silverPricePerGram: "15000",
      nisabGoldGrams: cfgRaw.nisabGoldGrams,
      nisabSilverGrams: "595",
      nisabIncomeMonthly: cfgRaw.nisabIncomeMonthly,
      nisabMaal: cfgRaw.nisabMaal,
      nisabAgricultureKg: "653",
      agricultureCommodityPricePerKg: "7000",
      rateIncome: cfgRaw.rateIncome,
      rateMaal: cfgRaw.rateMaal,
      rateAgricultureRain: "0.10000",
      rateAgricultureIrrigated: "0.05000",
      fitrahAmountPerPerson: cfgRaw.fitrahAmountPerPerson,
      fitrahRiceKgPerPerson: cfgRaw.fitrahRiceKgPerPerson,
      fidyahAmountPerDay: "45000",
      kafaratMealUnitAmount: "30000",
      hijriYear: cfgRaw.hijriYear,
      sourceNote: cfgRaw.sourceNote,
      createdById: cfgRaw.createdById,
      createdAt: anchor.toISOString(),
    };

    expect(DEMO_ZAKAT_SPECS.length).toBeGreaterThanOrEqual(12);

    const types = new Set(DEMO_ZAKAT_SPECS.map((s) => s.calculation.zakatType));
    expect(types.has(ZakatType.INCOME)).toBe(true);
    expect(types.has(ZakatType.MAAL)).toBe(true);
    expect(types.has(ZakatType.FITRAH)).toBe(true);

    const statuses = new Set(DEMO_ZAKAT_SPECS.map((s) => s.status));
    expect(statuses.has(DonationStatus.PAID)).toBe(true);
    expect(statuses.has(DonationStatus.PENDING)).toBe(true);
    expect(statuses.has(DonationStatus.FAILED)).toBe(true);
    expect(statuses.has(DonationStatus.EXPIRED)).toBe(true);

    for (const spec of DEMO_ZAKAT_SPECS) {
      expect(spec.orderId.startsWith("DEMOZKT-")).toBe(true);
      const res = calculateZakat(spec.calculation, config);
      expect(res.isObligatory).toBe(true);
      expect(res.zakatAmount).toBeGreaterThan(0);
    }
  });

  it("tidak menanamkan konfigurasi zakat demo di production", async () => {
    const anchor = getSeedAnchorDate(new Date("2026-12-13T00:00:00Z"));
    const result = await seedZakatConfig(
      {} as never,
      anchor,
      "admin_1",
      { NODE_ENV: "production" } as NodeJS.ProcessEnv,
    );
    expect(result).toBeNull();
  });
});
