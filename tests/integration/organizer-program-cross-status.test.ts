import {
  DistributionReportStatus,
  OrganizerMemberStatus,
  OrganizerType,
  ProgramCategoryType,
  ProgramStatus,
  Role,
  VerificationStatus,
} from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
  },
  organizerProfile: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  organizerMember: {
    updateMany: vi.fn(),
  },
  fundraiserProfile: {
    updateMany: vi.fn(),
  },
  program: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    updateMany: vi.fn(),
    aggregate: vi.fn(),
  },
  donation: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  donationPrayer: {
    create: vi.fn(),
  },
  distributionReport: {
    count: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
  notification: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: prismaMock,
}));

import { createDonation } from "@/features/donations/services/create-donation";
import { getPublicOrganizerById } from "@/features/organizers/services/get-public-organizer";
import { ACTIVE_VERIFIED_ORGANIZER_WHERE } from "@/features/organizers/services/organizer-profile";
import { changeProgramStatus } from "@/features/programs/services/change-program-status";
import { getProgramDetailBySlug } from "@/features/programs/services/get-program-detail";
import { approveProgram } from "@/features/programs/services/review-program";
import { PUBLIC_PROGRAM_STATUSES } from "@/features/programs/services/types";
import { changeUserRole } from "@/features/users/services/change-role";
import { setUserActiveStatus } from "@/features/users/services/set-active";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

const ADMIN = {
  id: "admin-cross-1",
  role: Role.ADMIN,
  name: "Admin",
  email: "admin@test.com",
};

function makeProgramDetailRow(
  slug: string,
  organizer: {
    name: string;
    verificationStatus: VerificationStatus;
    user: { isActive: boolean; role: Role };
  },
) {
  return {
    id: `prog-${slug}`,
    slug,
    title: `Program ${slug}`,
    summary: "Ringkasan program.",
    description: "<p>Deskripsi aman.</p>",
    coverImageUrl: "/cover.jpg",
    targetAmount: { toString: () => "10000000" },
    collectedAmount: { toString: () => "2000000" },
    donorCount: 10,
    status: ProgramStatus.ACTIVE,
    startDate: new Date("2026-12-01T00:00:00Z"),
    endDate: null,
    publishedAt: new Date("2026-12-02T00:00:00Z"),
    organizerId: `org-${slug}`,
    organizer,
    category: {
      id: "cat-1",
      slug: "sedekah",
      name: "Sedekah",
      type: ProgramCategoryType.SEDEKAH,
    },
    updates: [],
    prayers: [],
    donations: [],
  };
}

describe("organizer-program cross-status integration (real Prisma repos)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(
      async (cb: (tx: typeof prismaMock) => Promise<unknown>) => cb(prismaMock),
    );
  });

  it("blocks approveProgram and changeProgramStatus for unverified, inactive, or demoted organizers and allows active verified or platform programs", async () => {
    const blockedOrganizers = [
      {
        label: "SUBMITTED organizer",
        organizer: {
          userId: "u-submitted",
          verificationStatus: VerificationStatus.SUBMITTED,
          user: { isActive: true, role: Role.ORGANIZER },
        },
      },
      {
        label: "REJECTED organizer",
        organizer: {
          userId: "u-rejected",
          verificationStatus: VerificationStatus.REJECTED,
          user: { isActive: true, role: Role.ORGANIZER },
        },
      },
      {
        label: "inactive owner",
        organizer: {
          userId: "u-inactive",
          verificationStatus: VerificationStatus.APPROVED,
          user: { isActive: false, role: Role.ORGANIZER },
        },
      },
      {
        label: "demoted USER role",
        organizer: {
          userId: "u-demoted",
          verificationStatus: VerificationStatus.APPROVED,
          user: { isActive: true, role: Role.USER },
        },
      },
    ];

    for (const [idx, item] of blockedOrganizers.entries()) {
      prismaMock.program.findUnique.mockResolvedValueOnce({
        id: `prog-approve-blocked-${idx}`,
        title: `Blocked ${item.label}`,
        status: ProgramStatus.PENDING,
        publishedAt: null,
        organizerId: `org-blocked-${idx}`,
        organizer: item.organizer,
      });
      const approveRes = await approveProgram(ADMIN, `prog-approve-blocked-${idx}`, {
        activateImmediately: true,
      });
      expect(approveRes).toMatchObject({ ok: false, statusCode: 409 });

      prismaMock.program.findUnique.mockResolvedValueOnce({
        id: `prog-status-blocked-${idx}`,
        title: `Blocked ${item.label}`,
        status: ProgramStatus.APPROVED,
        publishedAt: null,
        organizerId: `org-blocked-${idx}`,
        organizer: item.organizer,
      });
      const statusRes = await changeProgramStatus(ADMIN, {
        programId: `prog-status-blocked-${idx}`,
        nextStatus: ProgramStatus.ACTIVE,
      });
      expect(statusRes).toMatchObject({ ok: false, statusCode: 409 });
    }
    expect(prismaMock.program.updateMany).not.toHaveBeenCalled();

    // Platform-owned program (organizerId: null) succeeds
    prismaMock.program.findUnique.mockResolvedValueOnce({
      id: "prog-platform-pending",
      title: "Program Platform",
      status: ProgramStatus.PENDING,
      publishedAt: null,
      organizerId: null,
      organizer: null,
    });
    prismaMock.program.updateMany.mockResolvedValueOnce({ count: 1 });
    const platformRes = await approveProgram(ADMIN, "prog-platform-pending", {
      activateImmediately: true,
    });
    expect(platformRes).toEqual({ ok: true, status: ProgramStatus.ACTIVE });

    // Active verified organizer succeeds
    prismaMock.program.findUnique.mockResolvedValueOnce({
      id: "prog-verified-approved",
      title: "Program Verified",
      status: ProgramStatus.APPROVED,
      publishedAt: null,
      organizerId: "org-verified",
      organizer: {
        userId: "u-verified",
        verificationStatus: VerificationStatus.APPROVED,
        user: { isActive: true, role: Role.ORGANIZER },
      },
    });
    prismaMock.program.updateMany.mockResolvedValueOnce({ count: 1 });
    const verifiedRes = await changeProgramStatus(ADMIN, {
      programId: "prog-verified-approved",
      nextStatus: ProgramStatus.ACTIVE,
    });
    expect(verifiedRes).toEqual({ ok: true, status: ProgramStatus.ACTIVE });
  });

  it("computes organizerApproved accurately in getProgramDetailBySlug across organizer status changes", async () => {
    prismaMock.program.findFirst.mockResolvedValueOnce(
      makeProgramDetailRow("cross-detail-active", {
        name: "Yayasan Aktif",
        verificationStatus: VerificationStatus.APPROVED,
        user: { isActive: true, role: Role.ORGANIZER },
      }),
    );
    const activeDetail = await getProgramDetailBySlug("cross-detail-active");
    expect(activeDetail?.organizerApproved).toBe(true);

    prismaMock.program.findFirst.mockResolvedValueOnce(
      makeProgramDetailRow("cross-detail-inactive", {
        name: "Yayasan Nonaktif",
        verificationStatus: VerificationStatus.APPROVED,
        user: { isActive: false, role: Role.ORGANIZER },
      }),
    );
    const inactiveDetail = await getProgramDetailBySlug("cross-detail-inactive");
    expect(inactiveDetail?.organizerApproved).toBe(false);

    prismaMock.program.findFirst.mockResolvedValueOnce(
      makeProgramDetailRow("cross-detail-demoted", {
        name: "Yayasan Demoted",
        verificationStatus: VerificationStatus.APPROVED,
        user: { isActive: true, role: Role.USER },
      }),
    );
    const demotedDetail = await getProgramDetailBySlug("cross-detail-demoted");
    expect(demotedDetail?.organizerApproved).toBe(false);

    prismaMock.program.findFirst.mockResolvedValueOnce(
      makeProgramDetailRow("cross-detail-rejected", {
        name: "Yayasan Dicabut",
        verificationStatus: VerificationStatus.REJECTED,
        user: { isActive: true, role: Role.ORGANIZER },
      }),
    );
    const rejectedDetail = await getProgramDetailBySlug("cross-detail-rejected");
    expect(rejectedDetail?.organizerApproved).toBe(false);
  });

  it("rejects donations when organizer is rejected/inactive/demoted and allows platform programs", async () => {
    const store = new MemoryRateLimitStore();
    const baseInput = {
      amount: 50_000,
      donorName: "Hamba Allah",
      donorPhone: "081234567890",
      isAnonymous: false,
    };

    const invalidCases = [
      {
        id: "prog-don-rejected",
        organizer: {
          verificationStatus: VerificationStatus.REJECTED,
          user: { isActive: true, role: Role.ORGANIZER },
        },
      },
      {
        id: "prog-don-inactive",
        organizer: {
          verificationStatus: VerificationStatus.APPROVED,
          user: { isActive: false, role: Role.ORGANIZER },
        },
      },
      {
        id: "prog-don-demoted",
        organizer: {
          verificationStatus: VerificationStatus.APPROVED,
          user: { isActive: true, role: Role.USER },
        },
      },
    ];

    for (const c of invalidCases) {
      prismaMock.program.findUnique.mockResolvedValueOnce({
        id: c.id,
        title: `Program ${c.id}`,
        status: ProgramStatus.ACTIVE,
        endDate: null,
        category: { type: ProgramCategoryType.SEDEKAH },
        organizerId: `org-${c.id}`,
        organizer: c.organizer,
      });

      const res = await createDonation(
        { ...baseInput, programId: c.id },
        { clientIp: "127.0.0.1" },
        { rateLimitStore: store },
      );
      expect(res).toMatchObject({ ok: false, statusCode: 422 });
    }
    expect(prismaMock.donation.create).not.toHaveBeenCalled();

    prismaMock.program.findUnique.mockResolvedValueOnce({
      id: "prog-don-platform",
      title: "Program Platform",
      status: ProgramStatus.ACTIVE,
      endDate: null,
      category: { type: ProgramCategoryType.SEDEKAH },
      organizerId: null,
      organizer: null,
    });
    prismaMock.donation.create.mockResolvedValueOnce({
      id: "don-platform-1",
      orderId: "DON-20261219-TEST000001",
    });

    const okRes = await createDonation(
      { ...baseInput, programId: "prog-don-platform" },
      { clientIp: "127.0.0.1" },
      { rateLimitStore: store },
    );
    expect(okRes.ok).toBe(true);
    expect(prismaMock.donation.create).toHaveBeenCalledTimes(1);
  });

  it("enforces ACTIVE_VERIFIED_ORGANIZER_WHERE and PUBLIC_PROGRAM_STATUSES in getPublicOrganizerById", async () => {
    prismaMock.organizerProfile.findFirst.mockResolvedValueOnce({
      id: "org-cross-public",
      type: OrganizerType.INSTITUTION,
      name: "Yayasan Amanah",
      description: "Lembaga sosial terverifikasi.",
      address: "Jakarta",
      websiteUrl: null,
      logoUrl: null,
      verifiedAt: new Date("2026-12-01T00:00:00Z"),
    });
    prismaMock.program.findMany.mockResolvedValueOnce([]);
    prismaMock.program.aggregate.mockResolvedValueOnce({
      _count: { _all: 2 },
      _sum: { donorCount: 30 },
    });
    prismaMock.distributionReport.count.mockResolvedValueOnce(1);

    const dto = await getPublicOrganizerById("org-cross-public");
    expect(dto).not.toBeNull();
    expect(prismaMock.organizerProfile.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "org-cross-public",
          ...ACTIVE_VERIFIED_ORGANIZER_WHERE,
        },
      }),
    );
    expect(prismaMock.program.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizerId: "org-cross-public",
          status: { in: PUBLIC_PROGRAM_STATUSES },
        },
      }),
    );
    expect(prismaMock.program.aggregate).toHaveBeenCalledWith({
      where: {
        organizerId: "org-cross-public",
        status: { in: PUBLIC_PROGRAM_STATUSES },
      },
      _count: { _all: true },
      _sum: { donorCount: true },
    });
    expect(prismaMock.distributionReport.count).toHaveBeenCalledWith({
      where: {
        status: DistributionReportStatus.PUBLISHED,
        program: {
          organizerId: "org-cross-public",
          status: { in: PUBLIC_PROGRAM_STATUSES },
        },
      },
    });
  });

  it("suspends active programs when deactivating or demoting an organizer owner", async () => {
    // Deactivating organizer owner via setUserActiveStatus
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: "owner-deactivate",
      role: Role.ORGANIZER,
      adminSubRole: null,
      isActive: true,
    });
    prismaMock.organizerProfile.findUnique.mockResolvedValueOnce({
      id: "org-deactivate",
    });
    prismaMock.program.findMany.mockResolvedValueOnce([
      { id: "prog-act-1", status: ProgramStatus.ACTIVE },
    ]);

    const deactivateRes = await setUserActiveStatus(ADMIN, {
      userId: "owner-deactivate",
      isActive: false,
      reason: "Penonaktifan akun karena investigasi kepatuhan.",
    });
    expect(deactivateRes).toEqual({ ok: true });
    expect(prismaMock.program.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["prog-act-1"] } },
      data: expect.objectContaining({ status: ProgramStatus.SUSPENDED }),
    });
    expect(prismaMock.organizerMember.updateMany).toHaveBeenCalledWith({
      where: {
        organizerId: "org-deactivate",
        status: {
          in: [OrganizerMemberStatus.ACTIVE, OrganizerMemberStatus.INVITED],
        },
      },
      data: expect.objectContaining({ status: OrganizerMemberStatus.REVOKED }),
    });
    expect(prismaMock.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "PROGRAM_SUSPENDED",
          entityType: "Program",
          entityId: "prog-act-1",
        }),
      }),
    );

    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(
      async (cb: (tx: typeof prismaMock) => Promise<unknown>) => cb(prismaMock),
    );

    // Demoting ORGANIZER to USER via changeUserRole
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: "owner-demote",
      role: Role.ORGANIZER,
      adminSubRole: null,
      isActive: true,
      organizerProfile: { verificationStatus: VerificationStatus.APPROVED },
      fundraiserProfile: null,
    });
    prismaMock.organizerProfile.findUnique.mockResolvedValueOnce({
      id: "org-demote",
      verificationStatus: VerificationStatus.APPROVED,
    });
    prismaMock.program.findMany.mockResolvedValueOnce([
      { id: "prog-act-2", status: ProgramStatus.ACTIVE },
    ]);

    const demoteRes = await changeUserRole(ADMIN, {
      userId: "owner-demote",
      newRole: Role.USER,
      reason: "Penurunan role organizer setelah evaluasi lembaga.",
    });
    expect(demoteRes.ok).toBe(true);
    expect(prismaMock.organizerProfile.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "org-demote" },
        data: expect.objectContaining({
          verificationStatus: VerificationStatus.REJECTED,
        }),
      }),
    );
    expect(prismaMock.program.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["prog-act-2"] } },
      data: expect.objectContaining({ status: ProgramStatus.SUSPENDED }),
    });
    expect(prismaMock.organizerMember.updateMany).toHaveBeenCalledWith({
      where: {
        organizerId: "org-demote",
        status: {
          in: [OrganizerMemberStatus.ACTIVE, OrganizerMemberStatus.INVITED],
        },
      },
      data: expect.objectContaining({ status: OrganizerMemberStatus.REVOKED }),
    });
  });
});
