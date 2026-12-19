import {
  ProgramCategoryType,
  ProgramStatus,
  Role,
  VerificationStatus,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { ACTIVE_VERIFIED_ORGANIZER_WHERE } from "@/features/organizers/services/organizer-profile";
import {
  buildProgramListOrderBy,
  buildProgramListWhere,
  listPrograms,
  type ListProgramsRepository,
} from "@/features/programs/services/list-programs";
import {
  mapProgramCard,
  type ProgramRecordLike,
} from "@/features/programs/services/types";

vi.mock("@/lib/db/prisma", () => ({
  prisma: {},
}));

function makeProgram(
  overrides: Partial<ProgramRecordLike> & { id: string; slug: string },
): ProgramRecordLike {
  return {
    title: `Program ${overrides.id}`,
    summary: "Ringkasan program",
    coverImageUrl: "/images/placeholder-cover.svg",
    targetAmount: "10000000.00",
    collectedAmount: "2000000.00",
    donorCount: 10,
    status: ProgramStatus.ACTIVE,
    endDate: new Date("2027-01-01T00:00:00Z"),
    publishedAt: new Date("2026-12-01T00:00:00Z"),
    category: {
      id: "cat-1",
      slug: "sedekah",
      name: "Sedekah",
      type: ProgramCategoryType.SEDEKAH,
    },
    ...overrides,
  };
}

describe("listPrograms service integration", () => {
  it("enforces public status filter and pagination", async () => {
    const records: ProgramRecordLike[] = Array.from({ length: 12 }, (_, idx) =>
      makeProgram({
        id: `p-${idx + 1}`,
        slug: `program-${idx + 1}`,
        status: idx === 11 ? ProgramStatus.DRAFT : ProgramStatus.ACTIVE,
      }),
    );

    const repo: ListProgramsRepository = {
      async countAndFind({ where, skip, take }) {
        const filtered = records.filter((item) => item.status === where.status);
        return {
          total: filtered.length,
          items: filtered.slice(skip, skip + take),
        };
      },
    };

    const page1 = await listPrograms({ halaman: "1" }, repo);
    expect(page1.total).toBe(11);
    expect(page1.totalPages).toBe(2);
    expect(page1.items).toHaveLength(10);

    const page2 = await listPrograms({ halaman: "2" }, repo);
    expect(page2.items).toHaveLength(1);
    expect(page2.items.every((item) => item.status === ProgramStatus.ACTIVE)).toBe(
      true,
    );
  });

  it("builds search, category, completed status, and sort clauses properly", () => {
    const now = new Date("2026-12-14T00:00:00Z");
    const where = buildProgramListWhere(
      {
        q: "air bersih",
        kategori: ProgramCategoryType.WAKAF,
        status: "selesai",
        urut: "mendesak",
        halaman: 1,
      },
      now,
    );

    expect(where.status).toBe(ProgramStatus.COMPLETED);
    expect(where.category).toEqual({ type: ProgramCategoryType.WAKAF });
    expect(where.endDate).toEqual({ not: null });
    expect(where.OR).toHaveLength(3);
    expect(where.OR).toContainEqual({
      organizer: { name: { contains: "air bersih", mode: "insensitive" } },
    });

    const activeWhere = buildProgramListWhere(
      {
        status: "aktif",
        urut: "terbaru",
        halaman: 1,
      },
      now,
    );
    expect(activeWhere.AND).toEqual([
      { OR: [{ endDate: null }, { endDate: { gt: now } }] },
      {
        OR: [
          { organizerId: null },
          { organizer: ACTIVE_VERIFIED_ORGANIZER_WHERE },
        ],
      },
    ]);

    const activeUrgentWhere = buildProgramListWhere(
      {
        status: "aktif",
        urut: "mendesak",
        halaman: 1,
      },
      now,
    );
    expect(activeUrgentWhere.endDate).toEqual({ gt: now });
    expect(activeUrgentWhere.AND).toEqual([
      {
        OR: [
          { organizerId: null },
          { organizer: ACTIVE_VERIFIED_ORGANIZER_WHERE },
        ],
      },
    ]);

    expect(buildProgramListOrderBy("mendesak")).toEqual([
      { endDate: "asc" },
      { publishedAt: "desc" },
    ]);
    expect(buildProgramListOrderBy("terbanyak")).toEqual([
      { collectedAmount: "desc" },
      { publishedAt: "desc" },
    ]);
  });

  it("ignores single-character search terms in query filter", () => {
    const where = buildProgramListWhere({
      q: "a",
      kategori: undefined,
      status: "aktif",
      urut: "terbaru",
      halaman: 1,
    });

    expect(where.OR).toBeUndefined();
  });

  it("maps organizer verification state onto program cards", () => {
    const verifiedCard = mapProgramCard(
      makeProgram({
        id: "p-verified",
        slug: "p-verified",
        organizer: {
          id: "org-1",
          name: "Yayasan Amanah",
          verificationStatus: VerificationStatus.APPROVED,
          user: { isActive: true, role: Role.ORGANIZER },
        },
      }),
    );
    expect(verifiedCard.organizer).toEqual({
      id: "org-1",
      name: "Yayasan Amanah",
      isVerified: true,
    });

    const inactiveCard = mapProgramCard(
      makeProgram({
        id: "p-inactive",
        slug: "p-inactive",
        organizer: {
          id: "org-2",
          name: "Yayasan Nonaktif",
          verificationStatus: VerificationStatus.APPROVED,
          user: { isActive: false, role: Role.ORGANIZER },
        },
      }),
    );
    expect(inactiveCard.organizer).toEqual({
      id: "org-2",
      name: "Yayasan Nonaktif",
      isVerified: false,
    });

    const platformCard = mapProgramCard(
      makeProgram({
        id: "p-platform",
        slug: "p-platform",
        organizer: null,
      }),
    );
    expect(platformCard.organizer).toBeNull();
  });
});
