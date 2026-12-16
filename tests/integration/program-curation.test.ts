import { ProgramCategoryType, ProgramStatus, Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  updateProgramCuration,
  type ProgramCurationRepository,
} from "@/features/programs/services/curate-program";
import { getHeroPrograms } from "@/features/programs/services/get-home-programs";
import {
  buildProgramListOrderBy,
  buildProgramListWhere,
  listPrograms,
} from "@/features/programs/services/list-programs";
import type { ProgramRecordLike } from "@/features/programs/services/types";
import { parseProgramQuery } from "@/lib/validations/program-query";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

function makeProgram(overrides: Partial<ProgramRecordLike> = {}): ProgramRecordLike {
  return {
    id: "prog_1",
    slug: "prog-1",
    title: "Program Kebaikan",
    summary: "Ringkasan program",
    coverImageUrl: "/img.jpg",
    targetAmount: "10000000",
    collectedAmount: "1000000",
    donorCount: 5,
    status: ProgramStatus.ACTIVE,
    isUrgent: false,
    heroOrder: null,
    endDate: null,
    publishedAt: new Date("2026-12-01T00:00:00Z"),
    category: {
      id: "cat_1",
      slug: "sedekah",
      name: "Sedekah",
      type: ProgramCategoryType.SEDEKAH,
    },
    ...overrides,
  };
}

describe("program curation, urgent badge & thematic tags", () => {
  it("prioritizes pinned heroOrder before falling back to newest publishedAt", async () => {
    const items = await getHeroPrograms({
      findActivePrograms: async () => [
        makeProgram({ id: "newest", publishedAt: new Date("2026-12-10T00:00:00Z"), heroOrder: null }),
        makeProgram({ id: "pin2", publishedAt: new Date("2026-11-01T00:00:00Z"), heroOrder: 2 }),
        makeProgram({ id: "pin1", publishedAt: new Date("2026-10-01T00:00:00Z"), heroOrder: 1 }),
      ],
    });

    expect(items.map((p) => p.id)).toEqual(["pin1", "pin2", "newest"]);
  });

  it("builds filter where & orderBy combining urgent, tag, search, and pagination", async () => {
    const query = parseProgramQuery({
      q: "ramadan",
      tag: "Ramadan",
      mendesak: "1",
      urut: "mendesak",
      halaman: "2",
    });
    const where = buildProgramListWhere(query);
    expect(where.isUrgent).toBe(true);
    expect(where.campaignTags).toEqual({
      some: { tag: { slug: "ramadan", isActive: true } },
    });
    expect(where.OR).toBeDefined();
    expect(buildProgramListOrderBy(query.urut)[0]).toEqual({ endDate: "asc" });

    const res = await listPrograms(
      { tag: "ramadan", mendesak: "1", halaman: "2" },
      {
        countAndFind: async ({ skip, take }) => {
          expect(skip).toBe(10);
          expect(take).toBe(10);
          return {
            total: 12,
            items: [makeProgram({ id: "p11", isUrgent: true })],
          };
        },
      },
    );
    expect(res.page).toBe(2);
    expect(res.totalPages).toBe(2);
    expect(res.items[0]?.isUrgent).toBe(true);
  });

  it("requires ADMIN role to update curation and records before/after snapshot", async () => {
    const saved: Array<{ after: unknown }> = [];
    const repo: ProgramCurationRepository = {
      findProgramCurationTarget: async (id) =>
        id === "prog_1"
          ? { id: "prog_1", isUrgent: false, heroOrder: null, tagIds: [] }
          : null,
      countExistingTags: async (ids) => ids.length,
      saveProgramCurationInTx: async (input) => {
        saved.push({ after: input.after });
      },
    };

    const denied = await updateProgramCuration(
      { id: "u1", email: "u@e.com", name: "User", role: Role.USER },
      { programId: "prog_1", isUrgent: true, heroOrder: 1, tagIds: ["tag_1"] },
      {},
      { repo },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.statusCode).toBe(403);

    const okRes = await updateProgramCuration(
      { id: "admin_1", email: "a@e.com", name: "Admin", role: Role.ADMIN },
      { programId: "prog_1", isUrgent: true, heroOrder: 1, tagIds: ["tag_1"] },
      {},
      { repo },
    );
    expect(okRes.ok).toBe(true);
    expect(saved[0]?.after).toEqual({
      isUrgent: true,
      heroOrder: 1,
      tagIds: ["tag_1"],
    });
  });
});
