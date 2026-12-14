import { describe, expect, it } from "vitest";
import { calculateMaalZakat } from "@/features/zakat/calculators";

const CONFIG = {
  nisabMaal: "85680000.00",
  rateMaal: "0.02500",
};

describe("calculateMaalZakat", () => {
  it("is not obligatory when haul is not checked even above nisab", () => {
    const res = calculateMaalZakat(
      {
        savings: 100_000_000,
        goldSilver: 0,
        investments: 0,
        receivables: 0,
        businessAssets: 0,
        debtDue: 0,
        haulMet: false,
      },
      CONFIG,
    );
    expect(res.isObligatory).toBe(false);
    expect(res.zakatAmount).toBe(0);
    expect(res.explanation).toContain("haul");
    expect(res.explanation).toContain("85.680.000");

    const belowNoHaul = calculateMaalZakat(
      {
        savings: 10_000_000,
        goldSilver: 0,
        investments: 0,
        receivables: 0,
        businessAssets: 0,
        debtDue: 0,
        haulMet: false,
      },
      CONFIG,
    );
    expect(belowNoHaul.isObligatory).toBe(false);
    expect(belowNoHaul.explanation).toContain("haul");
    expect(belowNoHaul.explanation).toContain("85.680.000");
  });

  it("is not obligatory below nisab or when debt exceeds assets", () => {
    const below = calculateMaalZakat(
      {
        savings: 50_000_000,
        goldSilver: 30_000_000,
        investments: 0,
        receivables: 0,
        businessAssets: 0,
        debtDue: 0,
        haulMet: true,
      },
      CONFIG,
    );
    expect(below.isObligatory).toBe(false);
    expect(below.zakatAmount).toBe(0);

    const negativeNet = calculateMaalZakat(
      {
        savings: 20_000_000,
        goldSilver: 0,
        investments: 0,
        receivables: 0,
        businessAssets: 0,
        debtDue: 50_000_000,
        haulMet: true,
      },
      CONFIG,
    );
    expect(negativeNet.netAssets).toBe(0);
    expect(negativeNet.isObligatory).toBe(false);
  });

  it("calculates exact maal zakat at nisab and above nisab when haul is met", () => {
    const exact = calculateMaalZakat(
      {
        savings: 50_000_000,
        goldSilver: 20_000_000,
        investments: 15_680_000,
        receivables: 5_000_000,
        businessAssets: 0,
        debtDue: 5_000_000,
        haulMet: true,
      },
      CONFIG,
    );
    expect(exact.netAssets).toBe(85_680_000);
    expect(exact.isObligatory).toBe(true);
    expect(exact.zakatAmount).toBe(2_142_000);
  });
});
