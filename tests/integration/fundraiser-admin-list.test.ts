import { FundraiserApplicationStatus, Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  fundraiserApplication: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  fundraiserReferral: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
}));

vi.mock("@/lib/db/prisma", () => ({ prisma: prismaMock }));

import { listAdminPersonalCampaigns } from "@/features/fundraisers/services/personal-campaign";
import { listFundraiserApplications } from "@/features/fundraisers/services/review-application";

describe("admin fundraiser pagination & search", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("paginates and searches fundraiser applications", async () => {
    prismaMock.fundraiserApplication.count.mockResolvedValueOnce(45);
    prismaMock.fundraiserApplication.findMany.mockResolvedValueOnce([
      {
        id: "app-21",
        userId: "u-21",
        motivation: "Membantu kampanye pendidikan",
        socialMediaUrl: null,
        status: FundraiserApplicationStatus.PENDING,
        rejectionReason: null,
        createdAt: new Date("2026-12-01T00:00:00Z"),
        reviewedAt: null,
        user: { name: "Siti", email: "siti@test.com", role: Role.USER },
      },
    ]);

    const res = await listFundraiserApplications({
      status: FundraiserApplicationStatus.PENDING,
      q: " pendidikan ",
      page: 2,
      pageSize: 20,
    });

    expect(prismaMock.fundraiserApplication.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 20,
        where: {
          status: FundraiserApplicationStatus.PENDING,
          OR: [
            { motivation: { contains: "pendidikan", mode: "insensitive" } },
            { user: { name: { contains: "pendidikan", mode: "insensitive" } } },
            { user: { email: { contains: "pendidikan", mode: "insensitive" } } },
          ],
        },
      }),
    );
    expect(res).toMatchObject({
      total: 45,
      page: 2,
      pageSize: 20,
      totalPages: 3,
    });
    expect(res.items[0]).toMatchObject({
      id: "app-21",
      userName: "Siti",
      userEmail: "siti@test.com",
    });
  });

  it("paginates and searches personal campaigns beyond 50 items", async () => {
    prismaMock.fundraiserReferral.count.mockResolvedValueOnce(65);
    prismaMock.fundraiserReferral.findMany.mockResolvedValueOnce([
      {
        id: "ref-51",
        code: "SITI-9999",
        customTitle: "Bantu Santri",
        personalStory: null,
        personalTarget: { toString: () => "1000000" },
        isPublished: true,
        moderatedNote: null,
        clickCount: 3,
        fundraiser: { displayName: "Siti", user: { email: "siti@test.com" } },
        program: { title: "Beasiswa Santri", slug: "beasiswa-santri" },
      },
    ]);

    const res = await listAdminPersonalCampaigns({
      q: "siti",
      page: 3,
      pageSize: 20,
    });

    expect(prismaMock.fundraiserReferral.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 40,
        take: 20,
        where: {
          OR: [
            { code: { contains: "siti", mode: "insensitive" } },
            { customTitle: { contains: "siti", mode: "insensitive" } },
            { personalStory: { contains: "siti", mode: "insensitive" } },
            { fundraiser: { displayName: { contains: "siti", mode: "insensitive" } } },
            { fundraiser: { user: { email: { contains: "siti", mode: "insensitive" } } } },
            { program: { title: { contains: "siti", mode: "insensitive" } } },
            { program: { slug: { contains: "siti", mode: "insensitive" } } },
          ],
        },
      }),
    );
    expect(res).toMatchObject({
      total: 65,
      page: 3,
      pageSize: 20,
      totalPages: 4,
    });
    expect(res.items[0]?.personalTarget).toBe("1000000");
  });
});
