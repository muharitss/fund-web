import { ProgramStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  calculateProgramProgress,
  canDonateToProgram,
  getPrayerAuthorName,
  getRemainingDays,
} from "@/features/programs/utils/program-metrics";

describe("program progress & metrics", () => {
  it("calculates progress capped at 100% and handles zero target safely", () => {
    expect(calculateProgramProgress("2500000", "10000000")).toEqual({
      percent: 25,
      rawPercent: 25,
      collected: 2500000,
      target: 10000000,
    });

    expect(calculateProgramProgress("15000000", "10000000")).toEqual({
      percent: 100,
      rawPercent: 150,
      collected: 15000000,
      target: 10000000,
    });

    expect(calculateProgramProgress("500000", "0")).toEqual({
      percent: 0,
      rawPercent: 0,
      collected: 500000,
      target: 0,
    });
  });

  it("formats remaining days and determines donation eligibility", () => {
    const now = new Date("2026-12-01T00:00:00Z");

    expect(getRemainingDays(null, now)).toEqual({
      status: "unlimited",
      daysLeft: null,
      label: "Tanpa batas waktu",
    });

    expect(getRemainingDays(new Date("2026-12-10T00:00:00Z"), now)).toEqual({
      status: "active",
      daysLeft: 9,
      label: "9 hari lagi",
    });

    expect(getRemainingDays(new Date("2026-11-30T00:00:00Z"), now)).toEqual({
      status: "ended",
      daysLeft: 0,
      label: "Berakhir",
    });

    expect(
      canDonateToProgram(ProgramStatus.ACTIVE, new Date("2026-12-10T00:00:00Z"), now),
    ).toBe(true);
    expect(
      canDonateToProgram(ProgramStatus.COMPLETED, new Date("2026-12-10T00:00:00Z"), now),
    ).toBe(false);
    expect(
      canDonateToProgram(ProgramStatus.ACTIVE, new Date("2026-11-30T00:00:00Z"), now),
    ).toBe(false);
  });

  it("masks anonymous or empty prayer authors as Hamba Allah", () => {
    expect(getPrayerAuthorName("Ahmad", false)).toBe("Ahmad");
    expect(getPrayerAuthorName("Ahmad", true)).toBe("Hamba Allah");
    expect(getPrayerAuthorName("   ", false)).toBe("Hamba Allah");
  });
});
