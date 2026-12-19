import { ProgramStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  getOrganizerProgramStats,
  getOwnedProgramForEdit,
  type ProgramStatsRepository,
} from "@/features/programs/services/get-program-stats";
import {
  getOrganizerDashboardSummary,
  listOrganizerPrograms,
  parseOrganizerProgramStatusFilter,
  type OrganizerProgramsRepository,
} from "@/features/programs/services/list-organizer-programs";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("organizer program dashboard & stats (IDOR + PAID + anonymity)", () => {
  it("computes dashboard summary strictly from PAID donations", async () => {
    const repo: OrganizerProgramsRepository = {
      countByStatus: async () => [
        { status: ProgramStatus.ACTIVE, count: 2 },
        { status: ProgramStatus.DRAFT, count: 1 },
      ],
      sumPaidDonationsForOrganizer: async () => ({
        totalAmount: "450000",
        donorCount: 3,
      }),
      findProgramsPage: async () => ({ total: 0, rows: [] }),
    };

    const summary = await getOrganizerDashboardSummary("org_1", repo);
    expect(summary.totalPrograms).toBe(3);
    expect(summary.countsByStatus.ACTIVE).toBe(2);
    expect(summary.countsByStatus.DRAFT).toBe(1);
    expect(summary.totalCollectedAmount).toBe("450000");
    expect(summary.totalDonorCount).toBe(3);
  });

  it("blocks IDOR access to another organizer program and hides donor PII/anonymous names", async () => {
    const aggregateFundraiserPaid = vi.fn(async () => ({
      amount: "150000",
      count: 1,
    }));
    const listRecentPaidDonations = vi.fn(async () => [
      {
        id: "d1",
        donorName: "Siti Rahma",
        isAnonymous: true,
        amount: { toString: () => "150000" },
        paidAt: new Date("2026-12-12T05:00:00Z"),
        createdAt: new Date("2026-12-12T05:00:00Z"),
      },
      {
        id: "d2",
        donorName: "Ahmad",
        isAnonymous: false,
        amount: { toString: () => "100000" },
        paidAt: new Date("2026-12-11T05:00:00Z"),
        createdAt: new Date("2026-12-11T05:00:00Z"),
      },
    ]);
    const listPaidDonationsSince = vi.fn(async () => [
      {
        amount: { toString: () => "150000" },
        paidAt: new Date("2026-12-12T05:00:00Z"),
        createdAt: new Date("2026-12-12T05:00:00Z"),
      },
      {
        amount: { toString: () => "100000" },
        paidAt: new Date("2026-12-11T05:00:00Z"),
        createdAt: new Date("2026-12-11T05:00:00Z"),
      },
    ]);

    const repo: ProgramStatsRepository = {
      findOwnedProgram: async (organizerId, programId) => {
        if (organizerId !== "org_owner" || programId !== "prog_1") return null;
        return {
          id: "prog_1",
          slug: "wakaf-alquran",
          title: "Wakaf Al-Quran",
          summary: "Penyaluran mushaf Al-Quran ke pelosok.",
          description: "<p>Deskripsi lengkap wakaf.</p>",
          coverImageUrl: "https://example.com/cover.jpg",
          categoryId: "cat_1",
          categoryName: "Wakaf",
          status: ProgramStatus.ACTIVE,
          rejectionReason: null,
          supportingDocUrl: null,
          targetAmount: { toString: () => "1000000" },
          collectedAmount: { toString: () => "250000" },
          donorCount: 2,
          startDate: new Date("2026-12-01T00:00:00Z"),
          endDate: null,
        };
      },
      aggregateFundraiserPaid,
      listRecentPaidDonations,
      listPaidDonationsSince,
    };

    const idorResult = await getOrganizerProgramStats("org_intruder", "prog_1", {
      repo,
    });
    expect(idorResult).toBeNull();
    expect(aggregateFundraiserPaid).not.toHaveBeenCalled();

    const editData = await getOwnedProgramForEdit("org_owner", "prog_1", {
      repo,
    });
    expect(editData).not.toBeNull();
    expect(editData!.title).toBe("Wakaf Al-Quran");
    expect(aggregateFundraiserPaid).not.toHaveBeenCalled();

    const stats = await getOrganizerProgramStats("org_owner", "prog_1", {
      repo,
      now: () => new Date("2026-12-12T12:00:00Z"),
    });
    expect(stats).not.toBeNull();
    expect(stats!.collectedAmount).toBe("250000");
    expect(stats!.donorCount).toBe(2);
    expect(stats!.fundraiserAttributedAmount).toBe("150000");
    expect(stats!.fundraiserAttributedCount).toBe(1);
    expect(stats!.recentDonors[0]?.donorName).toBe("Hamba Allah");
    expect(stats!.recentDonors[1]?.donorName).toBe("Ahmad");
    expect(stats!.dailyDonations).toHaveLength(30);
    expect(listRecentPaidDonations).toHaveBeenCalledWith("org_owner", "prog_1", 20);
  });

  it("ignores prototype property names in organizer status filter", () => {
    expect(parseOrganizerProgramStatusFilter("toString")).toBeUndefined();
    expect(parseOrganizerProgramStatusFilter("constructor")).toBeUndefined();
    expect(parseOrganizerProgramStatusFilter("__proto__")).toBeUndefined();
    expect(parseOrganizerProgramStatusFilter("ACTIVE")).toBe(ProgramStatus.ACTIVE);
  });

  it("uses Program collectedAmount and donorCount directly in listOrganizerPrograms", async () => {
    const now = new Date("2026-12-12T00:00:00Z");
    const repo: OrganizerProgramsRepository = {
      countByStatus: async () => [],
      sumPaidDonationsForOrganizer: async () => ({ totalAmount: "0", donorCount: 0 }),
      findProgramsPage: async () => ({
        total: 1,
        rows: [
          {
            id: "prog_adj",
            slug: "prog-adj",
            title: "Program Dengan Koreksi Ledger",
            status: ProgramStatus.ACTIVE,
            targetAmount: { toString: () => "1000000" },
            collectedAmount: { toString: () => "750000" },
            donorCount: 4,
            categoryName: "Sedekah",
            createdAt: now,
            updatedAt: now,
          },
        ],
      }),
    };

    const result = await listOrganizerPrograms("org_1", { page: 1, pageSize: 10 }, repo);
    expect(result.items[0]?.collectedAmount).toBe("750000");
    expect(result.items[0]?.donorCount).toBe(4);
  });
});
