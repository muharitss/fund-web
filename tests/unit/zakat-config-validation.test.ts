import { describe, expect, it } from "vitest";
import { zakatConfigInputSchema } from "@/lib/validations/zakat-config";

const VALID_INPUT = {
  effectiveFrom: "2026-12-01",
  goldPricePerGram: 1500000,
  nisabGoldGrams: 85,
  nisabIncomeMonthly: 7140000,
  nisabMaal: 85680000,
  rateIncome: 0.025,
  rateMaal: 0.025,
  fitrahAmountPerPerson: 45000,
  fitrahRiceKgPerPerson: 2.5,
  hijriYear: 1447,
  sourceNote: "SK BAZNAS No. 1 Tahun 2026 tentang Nisab Zakat",
};

describe("zakatConfigInputSchema", () => {
  it("accepts valid positive parameters and required sourceNote", () => {
    const res = zakatConfigInputSchema.safeParse(VALID_INPUT);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.rateIncome).toBe(0.025);
      expect(res.data.hijriYear).toBe(1447);
    }
  });

  it("rejects missing or too-short sourceNote", () => {
    const missing = zakatConfigInputSchema.safeParse({
      ...VALID_INPUT,
      sourceNote: "",
    });
    expect(missing.success).toBe(false);

    const short = zakatConfigInputSchema.safeParse({
      ...VALID_INPUT,
      sourceNote: "abc",
    });
    expect(short.success).toBe(false);
  });

  it("rejects non-positive numbers and rates outside (0, 1)", () => {
    expect(
      zakatConfigInputSchema.safeParse({
        ...VALID_INPUT,
        goldPricePerGram: 0,
      }).success,
    ).toBe(false);

    expect(
      zakatConfigInputSchema.safeParse({
        ...VALID_INPUT,
        nisabMaal: -100,
      }).success,
    ).toBe(false);

    expect(
      zakatConfigInputSchema.safeParse({
        ...VALID_INPUT,
        rateIncome: 1,
      }).success,
    ).toBe(false);

    expect(
      zakatConfigInputSchema.safeParse({
        ...VALID_INPUT,
        rateMaal: 0,
      }).success,
    ).toBe(false);

    expect(
      zakatConfigInputSchema.safeParse({
        ...VALID_INPUT,
        rateIncome: 0.000004,
      }).success,
    ).toBe(false);

    expect(
      zakatConfigInputSchema.safeParse({
        ...VALID_INPUT,
        rateIncome: 0.999999,
      }).success,
    ).toBe(false);

    expect(
      zakatConfigInputSchema.safeParse({
        ...VALID_INPUT,
        fitrahAmountPerPerson: 0.001,
      }).success,
    ).toBe(false);

    expect(
      zakatConfigInputSchema.safeParse({
        ...VALID_INPUT,
        nisabMaal: 0.001,
      }).success,
    ).toBe(false);
  });

  it("parses YYYY-MM-DD effectiveFrom in Asia/Jakarta midnight", () => {
    const res = zakatConfigInputSchema.safeParse({
      ...VALID_INPUT,
      effectiveFrom: "2026-12-14",
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.effectiveFrom.toISOString()).toBe("2026-12-13T17:00:00.000Z");
    }
  });
});
