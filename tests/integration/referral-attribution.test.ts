import { ProgramStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { POST as trackReferralPost } from "@/app/api/referrals/track/route";
import {
  createDonation,
  type CreateDonationRepository,
} from "@/features/donations/services/create-donation";
import {
  confirmDonationAttribution,
  type AttributionTxClient,
} from "@/features/fundraisers/services/attribute-donation";
import {
  getFundraiserDashboard,
  type FundraiserStatsRepository,
} from "@/features/fundraisers/services/get-fundraiser-stats";
import {
  getOrCreateProgramReferral,
  trackReferralClick,
  type ReferralTrackingRepository,
} from "@/features/fundraisers/services/track-referral";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("referral tracking & webhook attribution", () => {
  it("tracks clicks with cookie deduplication and ignores invalid/mismatched codes", async () => {
    let clicks = 0;
    const repo: ReferralTrackingRepository = {
      findFundraiserProfileByUserId: async () => null,
      findProgramForReferral: async () => null,
      findProgramReferral: async () => null,
      referralCodeExists: async () => false,
      createProgramReferral: async () => {
        throw new Error("unused");
      },
      findByCode: async (code) => {
        if (code !== "ABCD2345-WXYZ") return null;
        return {
          id: "ref_1",
          code: "ABCD2345-WXYZ",
          programId: "prog_a",
          programSlug: "wakaf-sumur",
          programStatus: ProgramStatus.ACTIVE,
          fundraiserId: "fr_1",
          fundraiserUserId: "user_fr",
          fundraiserActive: true,
        };
      },
      incrementClickCount: async () => {
        clicks += 1;
      },
    };

    const invalid = await trackReferralClick("TIDAKADA", "wakaf-sumur", null, { repo });
    expect(invalid.valid).toBe(false);

    const mismatch = await trackReferralClick("ABCD2345-WXYZ", "program-lain", null, { repo });
    expect(mismatch.valid).toBe(false);

    const firstHit = await trackReferralClick("abcd2345-wxyz", "wakaf-sumur", null, { repo });
    expect(firstHit).toEqual({ valid: true, code: "ABCD2345-WXYZ", counted: true });
    expect(clicks).toBe(1);

    const refreshHit = await trackReferralClick(
      "ABCD2345-WXYZ",
      "wakaf-sumur",
      "ABCD2345-WXYZ",
      { repo },
    );
    expect(refreshHit).toEqual({ valid: true, code: "ABCD2345-WXYZ", counted: false });
    expect(clicks).toBe(1);

    // Deduplikasi IP+kode tanpa cookie
    const dedupStore = new MemoryRateLimitStore();
    const firstIpHit = await trackReferralClick(
      "ABCD2345-WXYZ",
      "wakaf-sumur",
      null,
      { repo, clientIp: "198.51.100.1", rateLimitStore: dedupStore },
    );
    expect(firstIpHit).toEqual({ valid: true, code: "ABCD2345-WXYZ", counted: true });
    expect(clicks).toBe(2);

    const dupIpHit = await trackReferralClick(
      "ABCD2345-WXYZ",
      "wakaf-sumur",
      null,
      { repo, clientIp: "198.51.100.1", rateLimitStore: dedupStore },
    );
    expect(dupIpHit).toEqual({ valid: true, code: "ABCD2345-WXYZ", counted: false });
    expect(clicks).toBe(2);

    const otherIpHit = await trackReferralClick(
      "ABCD2345-WXYZ",
      "wakaf-sumur",
      null,
      { repo, clientIp: "198.51.100.2", rateLimitStore: dedupStore },
    );
    expect(otherIpHit).toEqual({ valid: true, code: "ABCD2345-WXYZ", counted: true });
    expect(clicks).toBe(3);
  });

  it("enforces origin check and per-IP rate limit on POST /api/referrals/track", async () => {
    const crossOriginReq = new Request("http://localhost:3000/api/referrals/track", {
      method: "POST",
      headers: {
        Origin: "https://evil.example",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref: "ABCD2345", programSlug: "wakaf-sumur" }),
    });
    const crossOriginRes = await trackReferralPost(crossOriginReq);
    expect(crossOriginRes.status).toBe(403);

    for (let i = 0; i < 30; i += 1) {
      const req = new Request("http://localhost:3000/api/referrals/track", {
        method: "POST",
        headers: {
          "x-forwarded-for": "198.51.100.10",
          "Content-Type": "application/json",
        },
        body: "{invalid",
      });
      const res = await trackReferralPost(req);
      expect(res.status).toBe(400);
    }

    const limitedRes = await trackReferralPost(
      new Request("http://localhost:3000/api/referrals/track", {
        method: "POST",
        headers: {
          "x-forwarded-for": "198.51.100.10",
          "Content-Type": "application/json",
        },
        body: "{invalid",
      }),
    );
    expect(limitedRes.status).toBe(429);
    expect(Number(limitedRes.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(limitedRes.headers.get("X-RateLimit-Remaining")).toBe("0");
  });

  it("blocks self-referral and mismatched program on donation creation, and attributes PAID idempotently", async () => {
    const donations: Array<{ id: string; fundraiserReferralId?: string | null }> = [];
    const donationRepo: CreateDonationRepository = {
      findProgramById: async (id) => ({
        id,
        status: ProgramStatus.ACTIVE,
        endDate: null,
      }),
      findByIdempotencyKey: async () => null,
      findReferralByCode: async (code) => {
        if (code !== "REF-PROGA") return null;
        return {
          id: "ref_a",
          programId: "prog_a",
          fundraiserUserId: "user_fr",
          fundraiserActive: true,
        };
      },
      createPendingDonation: async (input) => {
        const id = `don_${donations.length + 1}`;
        donations.push({ id, fundraiserReferralId: input.fundraiserReferralId });
        return { id, orderId: input.orderId };
      },
    };

    const store = new MemoryRateLimitStore();

    // Self-referral -> tidak diatribusikan.
    await createDonation(
      {
        programId: "prog_a",
        amount: 50_000,
        donorName: "Fundraiser Sendiri",
        donorEmail: "fr@example.com",
        isAnonymous: false,
      },
      { clientIp: "1.1.1.1", sessionUserId: "user_fr", referralCode: "REF-PROGA" },
      { repo: donationRepo, rateLimitStore: store },
    );
    expect(donations[0]?.fundraiserReferralId).toBeNull();

    // Program berbeda -> tidak diatribusikan.
    await createDonation(
      {
        programId: "prog_b",
        amount: 50_000,
        donorName: "Donatur B",
        donorEmail: "b@example.com",
        isAnonymous: false,
      },
      { clientIp: "1.1.1.2", sessionUserId: "user_other", referralCode: "REF-PROGA" },
      { repo: donationRepo, rateLimitStore: store },
    );
    expect(donations[1]?.fundraiserReferralId).toBeNull();

    // Program cocok & bukan self-referral -> referral tersimpan.
    await createDonation(
      {
        programId: "prog_a",
        amount: 75_000,
        donorName: "Donatur Sah",
        donorEmail: "sah@example.com",
        isAnonymous: false,
      },
      { clientIp: "1.1.1.3", sessionUserId: "user_donor", referralCode: "REF-PROGA" },
      { repo: donationRepo, rateLimitStore: store },
    );
    expect(donations[2]?.fundraiserReferralId).toBe("ref_a");

    // Atribusi idempotent saat webhook PAID ganda.
    const attributedDonations = new Set<string>();
    const txClient: AttributionTxClient = {
      fundraiserReferral: {
        findUnique: async () => ({
          id: "ref_a",
          programId: "prog_a",
          fundraiser: {
            userId: "user_fr",
            isActive: true,
            user: { isActive: true },
          },
        }),
      },
      fundraiserAttribution: {
        create: async ({ data }) => {
          if (attributedDonations.has(data.donationId)) {
            const err = new Error("Unique violation") as Error & { code: string };
            err.code = "P2002";
            throw err;
          }
          attributedDonations.add(data.donationId);
          return data;
        },
      },
    };

    const first = await confirmDonationAttribution(txClient, {
      donationId: "don_3",
      programId: "prog_a",
      donorUserId: "user_donor",
      fundraiserReferralId: "ref_a",
    });
    const duplicate = await confirmDonationAttribution(txClient, {
      donationId: "don_3",
      programId: "prog_a",
      donorUserId: "user_donor",
      fundraiserReferralId: "ref_a",
    });
    expect(first.attributed).toBe(true);
    expect(duplicate.attributed).toBe(false);
    expect(attributedDonations.size).toBe(1);

    const suspendedUserTx: AttributionTxClient = {
      fundraiserReferral: {
        findUnique: async () => ({
          id: "ref_a",
          programId: "prog_a",
          fundraiser: {
            userId: "user_fr",
            isActive: true,
            user: { isActive: false },
          },
        }),
      },
      fundraiserAttribution: {
        create: vi.fn(),
      },
    };
    const suspendedResult = await confirmDonationAttribution(suspendedUserTx, {
      donationId: "don_4",
      programId: "prog_a",
      donorUserId: "user_donor",
      fundraiserReferralId: "ref_a",
    });
    expect(suspendedResult.attributed).toBe(false);
    expect(suspendedUserTx.fundraiserAttribution.create).not.toHaveBeenCalled();
  });

  it("aggregates fundraiser dashboard totals exclusively from PAID donations", async () => {
    const statsRepo: FundraiserStatsRepository = {
      findProfileByUserId: async () => ({
        id: "fr_1",
        displayName: "Relawan A",
        referralCode: "ABCD2345",
        isActive: true,
      }),
      listReferralsWithPaidDonations: async () => [
        {
          id: "ref_1",
          code: "ABCD2345-1234",
          clickCount: 8,
          programId: "prog_a",
          programSlug: "wakaf-sumur",
          programTitle: "Wakaf Sumur",
          programStatus: ProgramStatus.ACTIVE,
          paidAmount: "100000.50",
          paidCount: 1,
        },
        {
          id: "ref_2",
          code: "ABCD2345-5678",
          clickCount: 4,
          programId: "prog_b",
          programSlug: "bantuan-pangan",
          programTitle: "Bantuan Pangan",
          programStatus: ProgramStatus.ACTIVE,
          paidAmount: "50000.50",
          paidCount: 1,
        },
      ],
      listActivePrograms: async () => [],
    };

    const dash = await getFundraiserDashboard("user_fr", statsRepo);
    expect(dash?.totalPaidAmount).toBe("150001");
    expect(dash?.referrals[0]?.paidAmount).toBe("100000.50");
    expect(dash?.totalPaidDonors).toBe(2);
    expect(dash?.totalClicks).toBe(12);

    const inactiveDash = await getFundraiserDashboard("user_fr", {
      ...statsRepo,
      findProfileByUserId: async () => ({
        id: "fr_1",
        displayName: "Relawan A",
        referralCode: "ABCD2345",
        isActive: false,
      }),
    });
    expect(inactiveDash).toBeNull();
  });

  it("returns existing referral on P2002 race and rethrows non-P2002 errors", async () => {
    let findCalls = 0;
    const raceRepo: ReferralTrackingRepository = {
      findFundraiserProfileByUserId: async () => ({
        id: "fr_1",
        referralCode: "ABCD2345",
        isActive: true,
      }),
      findProgramForReferral: async () => ({
        id: "prog_a",
        slug: "wakaf-sumur",
        status: ProgramStatus.ACTIVE,
      }),
      findProgramReferral: async () => {
        findCalls += 1;
        return findCalls === 1 ? null : { id: "ref_existing", code: "ABCD2345-WXYZ" };
      },
      referralCodeExists: async () => false,
      createProgramReferral: async () => {
        const err = new Error("Unique violation") as Error & { code: string };
        err.code = "P2002";
        throw err;
      },
      findByCode: async () => null,
      incrementClickCount: async () => undefined,
    };

    const res = await getOrCreateProgramReferral("user_fr", "prog_a", { repo: raceRepo });
    expect(res).toEqual({
      ok: true,
      referralId: "ref_existing",
      code: "ABCD2345-WXYZ",
      programSlug: "wakaf-sumur",
    });

    const failingRepo: ReferralTrackingRepository = {
      ...raceRepo,
      findProgramReferral: async () => null,
      createProgramReferral: async () => {
        throw new Error("DB down");
      },
    };
    await expect(
      getOrCreateProgramReferral("user_fr", "prog_a", { repo: failingRepo }),
    ).rejects.toThrow("DB down");
  });
});
