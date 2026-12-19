import {
  DistributionReportStatus,
  OrganizerType,
  ProgramCategoryType,
  ProgramStatus,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  organizerProfile: { findFirst: vi.fn() },
  program: { findMany: vi.fn(), aggregate: vi.fn() },
  distributionReport: { count: vi.fn() },
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: prismaMock,
}));

import { PUBLIC_PROGRAM_STATUSES } from "@/features/programs/services/types";
import {
  getPublicOrganizerById,
  type PublicOrganizerRepository,
} from "@/features/organizers/services/get-public-organizer";

describe("public organizer profile integration", () => {
  it("returns null for unapproved or missing organizer and returns sanitized public data for approved organizer", async () => {
    const repo: PublicOrganizerRepository = {
      async findApprovedById(id) {
        if (id !== "org-approved") return null;
        return {
          id: "org-approved",
          type: OrganizerType.INSTITUTION,
          name: "Yayasan Amanah",
          description: "Lembaga sosial pendidikan dan kesehatan.",
          address: "Jakarta Selatan",
          websiteUrl: "javascript:alert(1)",
          logoUrl: null,
          verifiedAt: new Date("2026-12-01T00:00:00.000Z"),
        };
      },
      async findPublicPrograms(_organizerId, pagination) {
        expect(pagination).toEqual({ skip: 10, take: 10 });
        return [
          {
            id: "prog-1",
            slug: "program-satu",
            title: "Program Satu",
            summary: "Ringkasan",
            coverImageUrl: "https://example.org/p1.jpg",
            targetAmount: { toString: () => "10000000" },
            collectedAmount: { toString: () => "4000000" },
            donorCount: 15,
            status: ProgramStatus.ACTIVE,
            endDate: null,
            publishedAt: new Date("2026-12-05T00:00:00.000Z"),
            category: {
              id: "cat-1",
              slug: "sedekah",
              name: "Sedekah",
              type: ProgramCategoryType.SEDEKAH,
            },
          },
        ];
      },
      async aggregatePublicProgramStats() {
        return {
          programCount: 25,
          totalDonorCount: 140,
        };
      },
      async countPublishedReports() {
        return 2;
      },
    };

    expect(await getPublicOrganizerById("org-pending", { repo })).toBeNull();

    const ok = await getPublicOrganizerById("org-approved", { repo, page: 2 });
    expect(ok).not.toBeNull();
    expect(ok?.name).toBe("Yayasan Amanah");
    expect(ok?.websiteUrl).toBeNull(); // unsafe javascript: URL sanitized away
    expect(ok?.stats).toEqual({
      programCount: 25,
      totalDonorCount: 140,
      publishedReportCount: 2,
    });
    expect(ok?.pagination).toEqual({
      page: 2,
      pageSize: 10,
      totalPages: 3,
    });
  });

  it("counts only published distribution reports and aggregates stats for public programs", async () => {
    prismaMock.organizerProfile.findFirst.mockResolvedValueOnce({
      id: "org-approved",
      type: OrganizerType.INSTITUTION,
      name: "Yayasan Amanah",
      description: "Lembaga sosial pendidikan dan kesehatan.",
      address: "Jakarta Selatan",
      websiteUrl: null,
      logoUrl: null,
      verifiedAt: new Date("2026-12-01T00:00:00.000Z"),
    });
    prismaMock.program.findMany.mockResolvedValueOnce([]);
    prismaMock.program.aggregate.mockResolvedValueOnce({
      _count: { _all: 12 },
      _sum: { donorCount: 85 },
    });
    prismaMock.distributionReport.count.mockResolvedValueOnce(0);

    const dto = await getPublicOrganizerById("org-approved", { page: 2 });
    expect(dto?.stats).toEqual({
      programCount: 12,
      totalDonorCount: 85,
      publishedReportCount: 0,
    });
    expect(dto?.pagination).toEqual({
      page: 2,
      pageSize: 10,
      totalPages: 2,
    });
    expect(prismaMock.program.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizerId: "org-approved",
          status: { in: PUBLIC_PROGRAM_STATUSES },
        },
        skip: 10,
        take: 10,
      }),
    );
    expect(prismaMock.program.aggregate).toHaveBeenCalledWith({
      where: {
        organizerId: "org-approved",
        status: { in: PUBLIC_PROGRAM_STATUSES },
      },
      _count: { _all: true },
      _sum: { donorCount: true },
    });
    expect(prismaMock.distributionReport.count).toHaveBeenCalledWith({
      where: {
        status: DistributionReportStatus.PUBLISHED,
        program: {
          organizerId: "org-approved",
          status: { in: PUBLIC_PROGRAM_STATUSES },
        },
      },
    });
  });
});
