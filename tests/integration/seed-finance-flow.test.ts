import { DistributionReportStatus, WithdrawalStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  DEMO_DISTRIBUTION_REPORTS,
  DEMO_DISTRIBUTIONS,
} from "../../prisma/seed/distributions";
import { DEMO_WITHDRAWALS } from "../../prisma/seed/withdrawals";

describe("seed fundraisers, withdrawals, and distributions integration", () => {
  it("memiliki >= 5 laporan penyaluran, 5 status pencairan, dan batas nominal konsisten", () => {
    expect(DEMO_DISTRIBUTION_REPORTS.length).toBeGreaterThanOrEqual(5);
    expect(
      DEMO_DISTRIBUTION_REPORTS.some(
        (r) => r.status === DistributionReportStatus.PUBLISHED,
      ),
    ).toBe(true);
    expect(
      DEMO_DISTRIBUTION_REPORTS.some(
        (r) => r.status === DistributionReportStatus.DRAFT,
      ),
    ).toBe(true);

    const wdStatuses = new Set(DEMO_WITHDRAWALS.map((w) => w.status));
    expect(wdStatuses.has(WithdrawalStatus.PENDING)).toBe(true);
    expect(wdStatuses.has(WithdrawalStatus.APPROVED)).toBe(true);
    expect(wdStatuses.has(WithdrawalStatus.PAID)).toBe(true);
    expect(wdStatuses.has(WithdrawalStatus.REJECTED)).toBe(true);
    expect(wdStatuses.has(WithdrawalStatus.CANCELLED)).toBe(true);

    for (const wd of DEMO_WITHDRAWALS) {
      expect(wd.bankName).toContain("CONTOH");
      expect(wd.accountNumber).toMatch(/^0{6,}/);
    }

    const paidWdByProgram = new Map<string, number>();
    for (const wd of DEMO_WITHDRAWALS) {
      if (wd.status === WithdrawalStatus.PAID) {
        paidWdByProgram.set(
          wd.programKey,
          (paidWdByProgram.get(wd.programKey) ?? 0) + Number(wd.amount),
        );
      }
    }

    const distByProgram = new Map<string, number>();
    for (const dist of DEMO_DISTRIBUTIONS) {
      distByProgram.set(
        dist.programKey,
        (distByProgram.get(dist.programKey) ?? 0) + Number(dist.amount),
      );
    }

    for (const [programKey, distSum] of distByProgram.entries()) {
      expect(distSum).toBeLessThanOrEqual(paidWdByProgram.get(programKey) ?? 0);
    }

    for (const rep of DEMO_DISTRIBUTION_REPORTS) {
      expect(rep.periodStartDaysAgo).toBeGreaterThanOrEqual(rep.periodEndDaysAgo);
      expect(rep.distributionIds.length).toBeGreaterThan(0);
    }
  });
});
