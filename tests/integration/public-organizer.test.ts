import { OrganizerType, ProgramCategoryType, ProgramStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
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
      async findPublicPrograms() {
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
      async countPublishedReports() {
        return 2;
      },
    };

    expect(await getPublicOrganizerById("org-pending", repo)).toBeNull();

    const ok = await getPublicOrganizerById("org-approved", repo);
    expect(ok).not.toBeNull();
    expect(ok?.name).toBe("Yayasan Amanah");
    expect(ok?.websiteUrl).toBeNull(); // unsafe javascript: URL sanitized away
    expect(ok?.stats).toEqual({
      programCount: 1,
      totalDonorCount: 15,
      publishedReportCount: 2,
    });
  });
});
