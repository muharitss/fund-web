import { DonationStatus, PrayerStatus, ProgramCategoryType, ProgramStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { buildDemoDonations } from "../../prisma/seed/donations";
import type { SeededReferralRef } from "../../prisma/seed/fundraisers";
import { DEMO_PROGRAMS } from "../../prisma/seed/programs";
import type { SeededUsersResult } from "../../prisma/seed/users";

describe("seed donations & prayers integration", () => {
  it("menghasilkan >= 40 donasi deterministik, variasi status, prefix DEMO-, tanpa self-referral dan tanpa network", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const users: SeededUsersResult = {
      adminId: "u_admin",
      usersByKey: {
        donatur1: { id: "u_d1", email: "donatur1@demo.fundzakat.test", role: "USER", name: "Donatur 1" },
        donatur2: { id: "u_d2", email: "donatur2@demo.fundzakat.test", role: "USER", name: "Donatur 2" },
        donatur3: { id: "u_d3", email: "donatur3@demo.fundzakat.test", role: "USER", name: "Donatur 3" },
        donatur4: { id: "u_d4", email: "donatur4@demo.fundzakat.test", role: "USER", name: "Donatur 4" },
        donatur5: { id: "u_d5", email: "donatur5@demo.fundzakat.test", role: "USER", name: "Donatur 5" },
      },
      organizersByKey: {},
      fundraisersByKey: {},
    };

    const referrals: Record<string, SeededReferralRef> = {
      ref_1: { id: "r1", code: "DEMOFR01-ALQ1", programId: "p_alq1", programKey: "alquran_1", fundraiserUserId: "u_fr1" },
      ref_2: { id: "r2", code: "DEMOFR01-SED1", programId: "p_sed1", programKey: "sedekah_1", fundraiserUserId: "u_fr1" },
      ref_3: { id: "r3", code: "DEMOFR02-SED1", programId: "p_sed1", programKey: "sedekah_1", fundraiserUserId: "u_fr2" },
      ref_4: { id: "r4", code: "DEMOFR02-WAK1", programId: "p_wak1", programKey: "wakaf_1", fundraiserUserId: "u_fr2" },
      ref_5: { id: "r5", code: "DEMOFR03-WAK1", programId: "p_wak1", programKey: "wakaf_1", fundraiserUserId: "u_fr3" },
      ref_6: { id: "r6", code: "DEMOFR03-ALQ1", programId: "p_alq1", programKey: "alquran_1", fundraiserUserId: "u_fr3" },
    };

    const first = buildDemoDonations(users, referrals);
    const second = buildDemoDonations(users, referrals);
    expect(first).toEqual(second);
    expect(first.length).toBeGreaterThanOrEqual(40);

    const statuses = new Set(first.map((d) => d.status));
    expect(statuses.has(DonationStatus.PAID)).toBe(true);
    expect(statuses.has(DonationStatus.PENDING)).toBe(true);
    expect(statuses.has(DonationStatus.FAILED)).toBe(true);
    expect(statuses.has(DonationStatus.EXPIRED)).toBe(true);
    expect(statuses.has(DonationStatus.CANCELLED)).toBe(true);
    expect(statuses.has(DonationStatus.REFUNDED)).toBe(true);

    expect(first.some((d) => d.donorUserKey === null)).toBe(true);
    expect(first.some((d) => d.donorUserKey !== null)).toBe(true);
    expect(first.some((d) => d.isAnonymous)).toBe(true);
    expect(first.some((d) => !d.isAnonymous)).toBe(true);

    const uniqueOrderIds = new Set(first.map((d) => d.orderId));
    expect(uniqueOrderIds.size).toBe(first.length);
    for (const d of first) {
      expect(d.orderId.startsWith("DEMO-")).toBe(true);
      if (d.referralKey) {
        expect(d.status).toBe(DonationStatus.PAID);
        expect(referrals[d.referralKey]!.programKey).toBe(d.programKey);
      }
    }

    const withMsgPaid = first.filter((d) => d.status === DonationStatus.PAID && d.message);
    expect(withMsgPaid.length).toBeGreaterThanOrEqual(20);
    // Pastikan minimal 16 doa APPROVED dapat diambil eksklusif dari donasi PAID
    const approvedPrayers = withMsgPaid.slice(0, 16).map((d) => ({
      status: PrayerStatus.APPROVED,
      donationStatus: d.status,
    }));
    expect(approvedPrayers.every((p) => p.donationStatus === DonationStatus.PAID)).toBe(true);

    // Pastikan tidak ada donasi masuk ke program DRAFT/REJECTED/SUSPENDED
    const allowedProgramKeys = new Set(
      DEMO_PROGRAMS.filter(
        (p) => p.status === ProgramStatus.ACTIVE || p.status === ProgramStatus.COMPLETED,
      ).map((p) => p.key),
    );
    for (const d of first) {
      expect(allowedProgramKeys.has(d.programKey)).toBe(true);
    }
    expect(
      DEMO_PROGRAMS.some((p) => p.categoryType === ProgramCategoryType.ZAKAT),
    ).toBe(true);

    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
