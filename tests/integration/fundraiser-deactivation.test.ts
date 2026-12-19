import { DonationStatus, ProgramStatus, Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => {
  const tx = {
    user: {
      update: vi.fn(),
      count: vi.fn(),
    },
    fundraiserProfile: {
      updateMany: vi.fn(),
    },
    organizerProfile: {
      findUnique: vi.fn().mockResolvedValue(null),
    },
    donation: {
      create: vi.fn(),
      groupBy: vi.fn(),
      aggregate: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
  };
  return {
    tx,
    user: {
      findUnique: vi.fn(),
    },
    fundraiserProfile: {
      findUnique: vi.fn(),
    },
    fundraiserReferral: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    program: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    donation: {
      create: vi.fn(),
      groupBy: vi.fn(),
      aggregate: vi.fn(),
    },
    $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
  };
});

vi.mock("@/lib/db/prisma", () => ({ prisma: prismaMock }));

import { createDonation } from "@/features/donations/services/create-donation";
import {
  confirmDonationAttribution,
  type AttributionTxClient,
} from "@/features/fundraisers/services/attribute-donation";
import { getFundraiserDashboard } from "@/features/fundraisers/services/get-fundraiser-stats";
import { getOgProgramCardData } from "@/features/fundraisers/services/og-program-card";
import {
  getPublicPersonalCampaign,
  updatePersonalCampaign,
} from "@/features/fundraisers/services/personal-campaign";
import {
  findVerifiedProgramReferral,
  getOrCreateProgramReferral,
  trackReferralClick,
} from "@/features/fundraisers/services/track-referral";
import { changeUserRole } from "@/features/users/services/change-role";
import { setUserActiveStatus } from "@/features/users/services/set-active";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

const SUPER_ADMIN = {
  id: "admin-1",
  role: Role.ADMIN,
  name: "Super Admin",
  email: "admin@test.com",
};

describe("fundraiser deactivation & user.isActive enforcement (prismaRepo)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deactivates fundraiserProfile when suspending user, and does not touch it when reactivating", async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: "user-fr",
      role: Role.FUNDRAISER,
      adminSubRole: null,
      isActive: true,
    });
    const suspendRes = await setUserActiveStatus(SUPER_ADMIN, {
      userId: "user-fr",
      isActive: false,
      reason: "Akun melanggar ketentuan platform donasi.",
    });
    expect(suspendRes).toEqual({ ok: true });
    expect(prismaMock.tx.fundraiserProfile.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-fr", isActive: true },
      data: { isActive: false },
    });

    vi.clearAllMocks();
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: "user-fr",
      role: Role.FUNDRAISER,
      adminSubRole: null,
      isActive: false,
    });
    const reactivateRes = await setUserActiveStatus(SUPER_ADMIN, {
      userId: "user-fr",
      isActive: true,
      reason: "Akun telah diverifikasi ulang oleh admin.",
    });
    expect(reactivateRes).toEqual({ ok: true });
    expect(prismaMock.tx.fundraiserProfile.updateMany).not.toHaveBeenCalled();
  });

  it("deactivates fundraiserProfile when demoting FUNDRAISER to USER, but keeps it when moving to ORGANIZER", async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: "user-fr",
      role: Role.FUNDRAISER,
      adminSubRole: null,
      isActive: true,
      organizerProfile: null,
      fundraiserProfile: { id: "fr-1", isActive: true },
    });
    const demoteRes = await changeUserRole(SUPER_ADMIN, {
      userId: "user-fr",
      newRole: Role.USER,
      reason: "Mencabut hak fundraiser atas evaluasi tim.",
    });
    expect(demoteRes).toEqual({ ok: true, warning: undefined });
    expect(prismaMock.tx.fundraiserProfile.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-fr", isActive: true },
      data: { isActive: false },
    });

    vi.clearAllMocks();
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: "user-fr",
      role: Role.FUNDRAISER,
      adminSubRole: null,
      isActive: true,
      organizerProfile: null,
      fundraiserProfile: { id: "fr-1", isActive: true },
    });
    const promoteOrgRes = await changeUserRole(SUPER_ADMIN, {
      userId: "user-fr",
      newRole: Role.ORGANIZER,
      reason: "Promosi mitra menjadi organizer resmi.",
    });
    expect(promoteOrgRes.ok).toBe(true);
    expect(prismaMock.tx.fundraiserProfile.updateMany).not.toHaveBeenCalled();
  });

  it("blocks public campaign, updates, referrals, OG personalization, donation attribution, and dashboard when user.isActive is false even if fundraiserProfile.isActive is true", async () => {
    const baseReferralRow = {
      id: "ref-1",
      code: "BUDI-1234",
      programId: "prog-1",
      fundraiserId: "fr-1",
      customTitle: "Judul Pribadi Relawan",
      personalStory: "Cerita personal",
      personalTarget: { toString: () => "1000000" },
      isPublished: true,
      moderatedNote: null,
      fundraiser: {
        userId: "user-fr",
        displayName: "Budi Relawan",
        isActive: true,
        user: { isActive: false },
      },
      program: {
        id: "prog-1",
        slug: "bantuan-pangan",
        title: "Program Resmi Pangan",
        summary: "Ringkasan",
        coverImageUrl: "https://example.com/cover.jpg",
        targetAmount: { toString: () => "10000000" },
        collectedAmount: { toString: () => "2000000" },
        status: ProgramStatus.ACTIVE,
        endDate: null,
        category: { name: "Sedekah" },
        organizer: { name: "Yayasan Resmi", verificationStatus: "APPROVED" },
      },
    };

    prismaMock.fundraiserReferral.findUnique.mockResolvedValue(baseReferralRow);
    prismaMock.fundraiserProfile.findUnique.mockResolvedValue({
      id: "fr-1",
      displayName: "Budi Relawan",
      referralCode: "BUDI",
      isActive: true,
      user: { isActive: false },
    });
    prismaMock.program.findUnique.mockResolvedValue({
      id: "prog-1",
      slug: "bantuan-pangan",
      title: "Program Resmi Pangan",
      status: ProgramStatus.ACTIVE,
      endDate: null,
      collectedAmount: { toString: () => "2000000" },
      targetAmount: { toString: () => "10000000" },
      donorCount: 10,
      category: { name: "Sedekah", type: "SEDEKAH" },
      organizerId: "org-1",
      organizer: {
        verificationStatus: "APPROVED",
        user: { isActive: true, role: Role.ORGANIZER },
      },
    });

    expect(await getPublicPersonalCampaign("bantuan-pangan", "BUDI-1234")).toBeNull();
    expect(prismaMock.donation.aggregate).not.toHaveBeenCalled();

    expect(
      await updatePersonalCampaign("user-fr", {
        referralId: "ref-1",
        customTitle: "Judul Baru",
        personalStory: "Cerita baru",
        personalTarget: "500000",
        isPublished: true,
      }),
    ).toMatchObject({ ok: false, statusCode: 403 });

    expect(await trackReferralClick("BUDI-1234", "bantuan-pangan")).toEqual({
      valid: false,
      counted: false,
    });

    expect(await findVerifiedProgramReferral("BUDI-1234", "prog-1")).toBeNull();

    expect(await getOrCreateProgramReferral("user-fr", "prog-1")).toMatchObject({
      ok: false,
      statusCode: 403,
    });

    const og = await getOgProgramCardData("bantuan-pangan", "BUDI-1234");
    expect(og?.fundraiserName).toBeNull();
    expect(og?.title).toBe("Program Resmi Pangan");

    prismaMock.tx.donation.create.mockResolvedValueOnce({
      id: "don-1",
      orderId: "ORD-TEST-1",
    });
    const donationRes = await createDonation(
      {
        programId: "prog-1",
        amount: 50_000,
        donorName: "Donatur Sah",
        donorEmail: "donatur@example.com",
        isAnonymous: false,
      },
      { clientIp: "10.0.0.1", referralCode: "BUDI-1234" },
      { rateLimitStore: new MemoryRateLimitStore() },
    );
    expect(donationRes.ok).toBe(true);
    expect(prismaMock.tx.donation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ fundraiserReferralId: null }),
      }),
    );

    const txClient: AttributionTxClient = {
      fundraiserReferral: {
        findUnique: async () => ({
          id: "ref-1",
          programId: "prog-1",
          fundraiser: {
            userId: "user-fr",
            isActive: true,
            user: { isActive: false },
          },
        }),
      },
      fundraiserAttribution: {
        create: vi.fn(),
      },
    };
    expect(
      await confirmDonationAttribution(txClient, {
        donationId: "don-1",
        programId: "prog-1",
        donorUserId: "donor-1",
        fundraiserReferralId: "ref-1",
      }),
    ).toEqual({ attributed: false });
    expect(txClient.fundraiserAttribution.create).not.toHaveBeenCalled();

    expect(await getFundraiserDashboard("user-fr")).toBeNull();
  });

  it("aggregates PAID donation stats in SQL without loading attribution rows", async () => {
    prismaMock.fundraiserProfile.findUnique.mockResolvedValueOnce({
      id: "fr-1",
      displayName: "Budi Relawan",
      referralCode: "BUDI",
      isActive: true,
      user: { isActive: true },
    });
    prismaMock.fundraiserReferral.findMany.mockResolvedValueOnce([
      {
        id: "ref-1",
        code: "BUDI-1",
        clickCount: 5,
        customTitle: null,
        personalStory: null,
        personalTarget: null,
        isPublished: true,
        moderatedNote: null,
        programId: "prog-1",
        program: {
          slug: "bantuan-pangan",
          title: "Bantuan Pangan",
          status: ProgramStatus.ACTIVE,
        },
      },
      {
        id: "ref-2",
        code: "BUDI-2",
        clickCount: 3,
        customTitle: null,
        personalStory: null,
        personalTarget: null,
        isPublished: true,
        moderatedNote: null,
        programId: "prog-2",
        program: {
          slug: "wakaf-sumur",
          title: "Wakaf Sumur",
          status: ProgramStatus.ACTIVE,
        },
      },
    ]);
    prismaMock.program.findMany.mockResolvedValueOnce([]);
    prismaMock.donation.groupBy.mockResolvedValueOnce([
      {
        fundraiserReferralId: "ref-1",
        _sum: { amount: { toString: () => "150000.00" } },
        _count: { _all: 2 },
      },
    ]);

    const dash = await getFundraiserDashboard("user-fr");
    expect(dash?.totalPaidAmount).toBe("150000");
    expect(dash?.totalPaidDonors).toBe(2);
    expect(dash?.referrals[0]).toMatchObject({ paidAmount: "150000", paidCount: 2 });
    expect(dash?.referrals[1]).toMatchObject({ paidAmount: "0", paidCount: 0 });
    expect(prismaMock.fundraiserReferral.findMany.mock.calls[0]?.[0]?.select).not.toHaveProperty(
      "attributions",
    );
    expect(prismaMock.donation.groupBy).toHaveBeenCalledWith({
      by: ["fundraiserReferralId"],
      where: {
        status: DonationStatus.PAID,
        fundraiserReferralId: { in: ["ref-1", "ref-2"] },
        fundraiserAttribution: { isNot: null },
      },
      _sum: { amount: true },
      _count: { _all: true },
    });

    vi.clearAllMocks();
    prismaMock.fundraiserProfile.findUnique.mockResolvedValueOnce({
      id: "fr-1",
      displayName: "Budi Relawan",
      referralCode: "BUDI",
      isActive: true,
      user: { isActive: true },
    });
    prismaMock.fundraiserReferral.findMany.mockResolvedValueOnce([]);
    prismaMock.program.findMany.mockResolvedValueOnce([]);
    const emptyDash = await getFundraiserDashboard("user-fr");
    expect(emptyDash?.totalPaidAmount).toBe("0");
    expect(prismaMock.donation.groupBy).not.toHaveBeenCalled();

    vi.clearAllMocks();
    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce({
      id: "ref-1",
      code: "BUDI-1234",
      customTitle: "Judul Pribadi",
      personalStory: "Cerita",
      personalTarget: { toString: () => "1000000" },
      isPublished: true,
      fundraiser: {
        displayName: "Budi Relawan",
        isActive: true,
        user: { isActive: true },
      },
      program: {
        id: "prog-1",
        slug: "bantuan-pangan",
        title: "Program Resmi Pangan",
        summary: "Ringkasan",
        coverImageUrl: "https://example.com/cover.jpg",
        targetAmount: { toString: () => "10000000" },
        collectedAmount: { toString: () => "2000000" },
        status: ProgramStatus.ACTIVE,
        endDate: null,
        category: { name: "Sedekah" },
        organizer: { name: "Yayasan Resmi", verificationStatus: "APPROVED" },
      },
    });
    prismaMock.donation.aggregate.mockResolvedValueOnce({
      _sum: { amount: { toString: () => "275000.00" } },
      _count: { _all: 3 },
    });

    const campaign = await getPublicPersonalCampaign("bantuan-pangan", "BUDI-1234");
    expect(campaign?.attributedPaidAmount).toBe("275000");
    expect(campaign?.attributedDonorCount).toBe(3);
    expect(prismaMock.fundraiserReferral.findUnique.mock.calls[0]?.[0]?.select).not.toHaveProperty(
      "attributions",
    );
    expect(prismaMock.donation.aggregate).toHaveBeenCalledWith({
      where: {
        status: DonationStatus.PAID,
        fundraiserAttribution: { is: { referralId: "ref-1" } },
      },
      _sum: { amount: true },
      _count: { _all: true },
    });
  });
});
