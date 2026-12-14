import { describe, expect, it } from "vitest";
import { calculateIncomeZakat } from "@/features/zakat/calculators";

const CONFIG = {
  nisabIncomeMonthly: "7140000.00",
  rateIncome: "0.02500",
};

describe("calculateIncomeZakat", () => {
  it("returns not obligatory when net income is zero or below nisab", () => {
    const zero = calculateIncomeZakat(
      {
        period: "MONTHLY",
        monthlyIncome: 0,
        otherMonthlyIncome: 0,
        monthlyDebt: 0,
      },
      CONFIG,
    );
    expect(zero.isObligatory).toBe(false);
    expect(zero.zakatAmount).toBe(0);

    const below = calculateIncomeZakat(
      {
        period: "MONTHLY",
        monthlyIncome: 7_500_000,
        otherMonthlyIncome: 0,
        monthlyDebt: 500_000,
      },
      CONFIG,
    );
    expect(below.netAmount).toBe(7_000_000);
    expect(below.isObligatory).toBe(false);
    expect(below.zakatAmount).toBe(0);
  });

  it("calculates obligatory zakat exactly at nisab and above nisab with ceiling", () => {
    const exact = calculateIncomeZakat(
      {
        period: "MONTHLY",
        monthlyIncome: 7_140_000,
        otherMonthlyIncome: 0,
        monthlyDebt: 0,
      },
      CONFIG,
    );
    expect(exact.isObligatory).toBe(true);
    expect(exact.zakatAmount).toBe(178_500);

    // 10_000_010 * 0.025 = 250_000.25 -> ceil -> 250_001
    const ceilCase = calculateIncomeZakat(
      {
        period: "MONTHLY",
        monthlyIncome: 10_000_010,
        otherMonthlyIncome: 0,
        monthlyDebt: 0,
      },
      CONFIG,
    );
    expect(ceilCase.isObligatory).toBe(true);
    expect(ceilCase.zakatAmount).toBe(250_001);
  });

  it("supports yearly period using 12x nisab and annual inputs directly", () => {
    const yearly = calculateIncomeZakat(
      {
        period: "YEARLY",
        monthlyIncome: 96_000_000,
        otherMonthlyIncome: 12_000_000,
        monthlyDebt: 12_000_000,
      },
      CONFIG,
    );
    expect(yearly.nisabAmount).toBe(85_680_000);
    expect(yearly.netAmount).toBe(96_000_000);
    expect(yearly.isObligatory).toBe(true);
    expect(yearly.zakatAmount).toBe(2_400_000);

    const yearlyBelow = calculateIncomeZakat(
      {
        period: "YEARLY",
        monthlyIncome: 8_000_000,
        otherMonthlyIncome: 0,
        monthlyDebt: 0,
      },
      CONFIG,
    );
    expect(yearlyBelow.netAmount).toBe(8_000_000);
    expect(yearlyBelow.isObligatory).toBe(false);
    expect(yearlyBelow.zakatAmount).toBe(0);

    const exactNisabMaal = calculateIncomeZakat(
      {
        period: "YEARLY",
        monthlyIncome: 119_000_000,
        otherMonthlyIncome: 0,
        monthlyDebt: 0,
      },
      {
        nisabIncomeMonthly: "9916667.00",
        nisabMaal: "119000000.00",
        rateIncome: "0.02500",
      },
    );
    expect(exactNisabMaal.nisabAmount).toBe(119_000_000);
    expect(exactNisabMaal.isObligatory).toBe(true);
    expect(exactNisabMaal.zakatAmount).toBe(2_975_000);
  });
});
