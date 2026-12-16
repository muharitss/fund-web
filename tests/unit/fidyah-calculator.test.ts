import { describe, expect, it } from "vitest";
import { calculateFidyahKafarat } from "@/features/zakat/calculators/fidyah";
import { createFidyahTransactionSchema } from "@/lib/validations/fidyah";

const CONFIG = {
  fidyahAmountPerDay: "45000.00",
  kafaratMealUnitAmount: "30000.00",
};

describe("calculateFidyahKafarat", () => {
  it("calculates fidyah using active daily rate", () => {
    const res = calculateFidyahKafarat({ type: "FIDYAH", days: 7 }, CONFIG);
    expect(res.amount).toBe(315_000);
    expect(res.unitAmount).toBe(45_000);
    expect(res.quantity).toBe(7);
  });

  it("calculates kafarat in MEALS and FIXED_AMOUNT modes", () => {
    const meals10 = calculateFidyahKafarat(
      { type: "KAFARAT", mode: "MEALS", mealCount: 10 },
      CONFIG,
    );
    expect(meals10.amount).toBe(300_000);

    const meals60 = calculateFidyahKafarat(
      { type: "KAFARAT", mode: "MEALS", mealCount: 60 },
      CONFIG,
    );
    expect(meals60.amount).toBe(1_800_000);

    const fixed = calculateFidyahKafarat(
      {
        type: "KAFARAT",
        mode: "FIXED_AMOUNT",
        mealCount: 10,
        fixedAmount: 500_000,
      },
      CONFIG,
    );
    expect(fixed.amount).toBe(500_000);
  });

  it("validates fidyah days range and contact presence", () => {
    expect(
      createFidyahTransactionSchema.safeParse({
        calculation: { type: "FIDYAH", days: 0 },
        payerName: "Fulan",
        payerEmail: "fulan@example.com",
      }).success,
    ).toBe(false);

    expect(
      createFidyahTransactionSchema.safeParse({
        calculation: { type: "FIDYAH", days: 400 },
        payerName: "Fulan",
        payerEmail: "fulan@example.com",
      }).success,
    ).toBe(false);

    expect(
      createFidyahTransactionSchema.safeParse({
        calculation: { type: "FIDYAH", days: 5 },
        payerName: "Fulan",
      }).success,
    ).toBe(false);
  });
});
