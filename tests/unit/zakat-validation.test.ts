import { describe, expect, it } from "vitest";
import {
  ceilDecimalToRupiah,
  formatDecimalId,
  multiplyDecimalByInt,
  multiplyRupiahAndCeil,
  parseDecimalString,
} from "@/features/zakat/calculators/decimal-math";
import { calculateZakat } from "@/features/zakat/calculators";
import { createZakatTransactionSchema } from "@/lib/validations/zakat";

const SAMPLE_CONFIG = {
  id: "cfg_1",
  isActive: true,
  effectiveFrom: "2026-01-01T00:00:00.000Z",
  goldPricePerGram: "1500000.00",
  silverPricePerGram: "15000.00",
  nisabGoldGrams: "85.0000",
  nisabSilverGrams: "595.0000",
  nisabIncomeMonthly: "10625000.00",
  nisabMaal: "127500000.00",
  nisabAgricultureKg: "653.000",
  agricultureCommodityPricePerKg: "7000.00",
  rateIncome: "0.02500",
  rateMaal: "0.02500",
  rateAgricultureRain: "0.10000",
  rateAgricultureIrrigated: "0.05000",
  fitrahAmountPerPerson: "45000.00",
  fitrahRiceKgPerPerson: "2.500",
  fidyahAmountPerDay: "45000.00",
  kafaratMealUnitAmount: "30000.00",
  hijriYear: 1447,
  sourceNote: "Contoh",
  createdById: null,
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("validasi zakat & aritmetika desimal", () => {
  it("menghitung pembulatan ke atas ke Rupiah penuh tanpa galat float", () => {
    expect(parseDecimalString("0.025")).toEqual({ intValue: 25n, scale: 3 });
    expect(() => parseDecimalString("-10")).toThrow();
    expect(ceilDecimalToRupiah("100.01")).toBe(101);
    expect(ceilDecimalToRupiah("100.00")).toBe(100);
    expect(multiplyRupiahAndCeil(1001, "0.025")).toBe(26);
    expect(multiplyDecimalByInt("2.500", 3)).toBe("7.5");
    expect(formatDecimalId("2.500")).toBe("2,5");
    expect(formatDecimalId("2.000")).toBe("2");
    expect(formatDecimalId("10")).toBe("10");
    expect(formatDecimalId("7.5")).toBe("7,5");
  });

  it("menerima input zakat valid dan mewajibkan minimal email atau nomor WhatsApp", () => {
    const valid = createZakatTransactionSchema.safeParse({
      calculation: {
        zakatType: "INCOME",
        period: "MONTHLY",
        monthlyIncome: 15_000_000,
        otherMonthlyIncome: 0,
        monthlyDebt: 0,
      },
      muzakkiName: "Ahmad Muzakki",
      muzakkiPhone: "0812-3456-7890",
      isAnonymous: false,
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.muzakkiPhone).toBe("081234567890");
    }

    const noContact = createZakatTransactionSchema.safeParse({
      calculation: { zakatType: "FITRAH", personCount: 2, paymentMode: "MONEY" },
      muzakkiName: "Ahmad",
    });
    expect(noContact.success).toBe(false);

    const negIncome = createZakatTransactionSchema.safeParse({
      calculation: {
        zakatType: "INCOME",
        period: "MONTHLY",
        monthlyIncome: -5000,
      },
      muzakkiName: "Ahmad",
      muzakkiEmail: "a@example.com",
    });
    expect(negIncome.success).toBe(false);
  });

  it("dispatcher calculateZakat mengarahkan ketiga jenis zakat dengan benar", () => {
    expect(
      calculateZakat(
        {
          zakatType: "INCOME",
          period: "MONTHLY",
          monthlyIncome: 12_000_000,
          otherMonthlyIncome: 0,
          monthlyDebt: 0,
        },
        SAMPLE_CONFIG,
      ).zakatType,
    ).toBe("INCOME");

    expect(
      calculateZakat(
        {
          zakatType: "MAAL",
          savings: 150_000_000,
          goldSilver: 0,
          investments: 0,
          receivables: 0,
          businessAssets: 0,
          debtDue: 0,
          haulMet: true,
        },
        SAMPLE_CONFIG,
      ).zakatType,
    ).toBe("MAAL");

    const fitrahRes = calculateZakat(
      { zakatType: "FITRAH", personCount: 2, paymentMode: "RICE" },
      SAMPLE_CONFIG,
    );
    expect(fitrahRes.zakatType).toBe("FITRAH");
    if (fitrahRes.zakatType === "FITRAH") {
      expect(fitrahRes.riceKgTotal).toBe("5");
    }
  });
});
