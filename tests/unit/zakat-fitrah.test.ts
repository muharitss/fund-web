import { describe, expect, it } from "vitest";
import { calculateFitrahZakat } from "@/features/zakat/calculators";
import { zakatCalculationInputSchema } from "@/lib/validations/zakat";

const CONFIG = {
  fitrahAmountPerPerson: "45000.00",
  fitrahRiceKgPerPerson: "2.500",
  hijriYear: 1447,
};

describe("calculateFitrahZakat", () => {
  it("multiplies personCount by fitrah amount and rice weight from config", () => {
    const money = calculateFitrahZakat(
      { personCount: 4, paymentMode: "MONEY" },
      CONFIG,
    );
    expect(money.isObligatory).toBe(true);
    expect(money.zakatAmount).toBe(180_000);
    expect(money.riceKgTotal).toBe("10");

    const rice = calculateFitrahZakat(
      { personCount: 3, paymentMode: "RICE" },
      CONFIG,
    );
    expect(rice.zakatAmount).toBe(135_000);
    expect(rice.riceKgTotal).toBe("7.5");
    expect(rice.explanation).toContain("2,5 kg/jiwa");
    expect(rice.explanation).toContain("7,5 kg");
    expect(rice.explanation).not.toContain("2.500");
  });

  it("rejects negative or zero values in zakat validation schema", () => {
    expect(
      zakatCalculationInputSchema.safeParse({
        zakatType: "FITRAH",
        personCount: 0,
        paymentMode: "MONEY",
      }).success,
    ).toBe(false);

    expect(
      zakatCalculationInputSchema.safeParse({
        zakatType: "INCOME",
        period: "MONTHLY",
        monthlyIncome: -1000,
        otherMonthlyIncome: 0,
        monthlyDebt: 0,
      }).success,
    ).toBe(false);
  });
});
