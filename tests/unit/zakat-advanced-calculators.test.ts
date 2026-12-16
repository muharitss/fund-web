import { describe, expect, it } from "vitest";
import {
  calculateAgricultureZakat,
  calculateGoldSilverZakat,
  calculateInvestmentZakat,
  calculateTradeZakat,
} from "@/features/zakat/calculators";

const BASE_CONFIG = {
  goldPricePerGram: "1500000.00",
  silverPricePerGram: "15000.00",
  nisabGoldGrams: "85.0000",
  nisabSilverGrams: "595.0000",
  nisabMaal: "127500000.00",
  nisabAgricultureKg: "653.000",
  agricultureCommodityPricePerKg: "7000.00",
  rateMaal: "0.02500",
  rateAgricultureRain: "0.10000",
  rateAgricultureIrrigated: "0.05000",
};

describe("advanced zakat calculators", () => {
  it("calculates GOLD_SILVER subtracting worn jewelry with decimal precision", () => {
    const below = calculateGoldSilverZakat(
      { metalType: "GOLD", grossGrams: 100, wornJewelryGrams: 20, haulMet: true },
      BASE_CONFIG,
    );
    expect(below.netGrams).toBe("80");
    expect(below.isObligatory).toBe(false);
    expect(below.zakatAmount).toBe(0);

    const goldExact = calculateGoldSilverZakat(
      { metalType: "GOLD", grossGrams: 100.5, wornJewelryGrams: 15.5, haulMet: true },
      BASE_CONFIG,
    );
    expect(goldExact.netGrams).toBe("85");
    expect(goldExact.isObligatory).toBe(true);
    // 85 * 1.500.000 * 0.025 = 3.187.500
    expect(goldExact.zakatAmount).toBe(3_187_500);

    const silverObligatory = calculateGoldSilverZakat(
      { metalType: "SILVER", grossGrams: 600, wornJewelryGrams: 0, haulMet: true },
      BASE_CONFIG,
    );
    expect(silverObligatory.isObligatory).toBe(true);
    // 600 * 15.000 * 0.025 = 225.000
    expect(silverObligatory.zakatAmount).toBe(225_000);
  });

  it("calculates TRADE zakat with working capital, cash, receivables, minus debt", () => {
    const res = calculateTradeZakat(
      {
        workingCapital: 100_000_000,
        businessCash: 30_000_000,
        receivables: 20_000_000,
        shortTermDebt: 10_000_000,
        haulMet: true,
      },
      BASE_CONFIG,
    );
    expect(res.netAssets).toBe(140_000_000);
    expect(res.isObligatory).toBe(true);
    expect(res.zakatAmount).toBe(3_500_000);

    const noHaul = calculateTradeZakat(
      {
        workingCapital: 200_000_000,
        businessCash: 0,
        receivables: 0,
        shortTermDebt: 0,
        haulMet: false,
      },
      BASE_CONFIG,
    );
    expect(noHaul.isObligatory).toBe(false);
    expect(noHaul.zakatAmount).toBe(0);
  });

  it("calculates INVESTMENT zakat in portfolio and dividend modes", () => {
    const portfolio = calculateInvestmentZakat(
      {
        mode: "PORTFOLIO",
        portfolioOrProfitValue: 150_000_000,
        debtDue: 0,
        haulMet: true,
      },
      BASE_CONFIG,
    );
    expect(portfolio.isObligatory).toBe(true);
    expect(portfolio.zakatAmount).toBe(3_750_000);

    const belowNisab = calculateInvestmentZakat(
      {
        mode: "DIVIDEND_PROFIT",
        portfolioOrProfitValue: 50_000_000,
        debtDue: 0,
        haulMet: true,
      },
      BASE_CONFIG,
    );
    expect(belowNisab.isObligatory).toBe(false);
    expect(belowNisab.zakatAmount).toBe(0);
  });

  it("calculates AGRICULTURE zakat for rain-fed (10%) and irrigated (5%)", () => {
    const rainKg = calculateAgricultureZakat(
      {
        inputMode: "KG",
        harvestKg: 1000,
        harvestValueRupiah: 0,
        irrigationType: "RAIN_FED",
      },
      BASE_CONFIG,
    );
    expect(rainKg.isObligatory).toBe(true);
    expect(rainKg.zakatKg).toBe("100");
    expect(rainKg.zakatAmount).toBe(700_000);

    const irrigatedRupiah = calculateAgricultureZakat(
      {
        inputMode: "RUPIAH",
        harvestKg: 0,
        harvestValueRupiah: 10_000_000,
        irrigationType: "IRRIGATED",
      },
      BASE_CONFIG,
    );
    expect(irrigatedRupiah.isObligatory).toBe(true);
    expect(irrigatedRupiah.zakatAmount).toBe(500_000);

    const below = calculateAgricultureZakat(
      {
        inputMode: "KG",
        harvestKg: 600,
        harvestValueRupiah: 0,
        irrigationType: "RAIN_FED",
      },
      BASE_CONFIG,
    );
    expect(below.isObligatory).toBe(false);
    expect(below.zakatAmount).toBe(0);
  });
});
