import { existsSync } from "node:fs";
import path from "node:path";
import { ProgramCategoryType, ProgramStatus, type PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { buildProgramListWhere } from "@/features/programs/services/list-programs";
import { DEMO_PROGRAM_CATEGORIES, seedCategories } from "../../prisma/seed/categories";
import { getSeedAnchorDate } from "../../prisma/seed/helpers";
import { DEMO_PROGRAMS, seedPrograms } from "../../prisma/seed/programs";
import type { SeededUsersResult } from "../../prisma/seed/users";

describe("seed programs integration", () => {
  it("memiliki >= 16 program, 4 per kategori, semua status, aset lokal, dan idempotent", async () => {
    expect(DEMO_PROGRAM_CATEGORIES).toHaveLength(4);
    expect(DEMO_PROGRAMS.length).toBeGreaterThanOrEqual(16);

    for (const cat of Object.values(ProgramCategoryType)) {
      expect(DEMO_PROGRAMS.filter((p) => p.categoryType === cat)).toHaveLength(4);
    }

    const statuses = new Set(DEMO_PROGRAMS.map((p) => p.status));
    expect(statuses.has(ProgramStatus.ACTIVE)).toBe(true);
    expect(statuses.has(ProgramStatus.COMPLETED)).toBe(true);
    expect(statuses.has(ProgramStatus.PENDING)).toBe(true);
    expect(statuses.has(ProgramStatus.REJECTED)).toBe(true);
    expect(statuses.has(ProgramStatus.DRAFT)).toBe(true);
    expect(statuses.has(ProgramStatus.SUSPENDED)).toBe(true);

    for (const prog of DEMO_PROGRAMS) {
      expect(prog.title.startsWith("[DEMO]")).toBe(true);
      const isLocalSeedAsset = prog.coverImageUrl.startsWith("/images/seed/");
      const isCloudinaryAsset = prog.coverImageUrl.startsWith("https://res.cloudinary.com/");
      expect(isLocalSeedAsset || isCloudinaryAsset).toBe(true);
      if (isLocalSeedAsset) {
        const localFile = path.resolve(process.cwd(), "public", prog.coverImageUrl.slice(1));
        expect(existsSync(localFile)).toBe(true);
      }
      if (prog.status === ProgramStatus.REJECTED) {
        expect(prog.rejectionReason).toBeTruthy();
      }
    }

    const categoryStore = new Map<string, { id: string; type: ProgramCategoryType }>();
    const programStore = new Map<string, { id: string; slug: string; title: string; status: ProgramStatus; startDate: Date }>();
    let seq = 1;

    const fakePrisma = {
      programCategory: {
        upsert: async ({ where, create }: { where: { slug: string }; create: { type: ProgramCategoryType } }) => {
          const hit = categoryStore.get(where.slug);
          if (hit) return hit;
          const row = { id: `cat_${seq++}`, type: create.type };
          categoryStore.set(where.slug, row);
          return row;
        },
      },
      program: {
        upsert: async ({ where, create }: { where: { slug: string }; create: { slug: string; title: string; status: ProgramStatus; startDate: Date } }) => {
          const hit = programStore.get(where.slug);
          if (hit) return hit;
          const row = {
            id: `prog_${seq++}`,
            slug: create.slug,
            title: create.title,
            status: create.status,
            startDate: create.startDate,
          };
          programStore.set(where.slug, row);
          return row;
        },
      },
    } as unknown as PrismaClient;

    const fakeUsers: SeededUsersResult = {
      adminId: "u_admin",
      usersByKey: {},
      organizersByKey: {
        organizer1: { id: "org_1", userId: "u_o1", status: "APPROVED" },
        organizer2: { id: "org_2", userId: "u_o2", status: "APPROVED" },
        organizer3: { id: "org_3", userId: "u_o3", status: "SUBMITTED" },
      },
      fundraisersByKey: {},
    };

    const anchor = getSeedAnchorDate(new Date("2026-12-13T00:00:00Z"));
    const cats = await seedCategories(fakePrisma);
    for (const spec of DEMO_PROGRAMS) {
      expect(fakeUsers.organizersByKey[spec.organizerKey]?.status).toBe("APPROVED");
    }
    await seedPrograms(fakePrisma, anchor, cats, fakeUsers);
    expect(programStore.size).toBe(DEMO_PROGRAMS.length);
    await seedPrograms(fakePrisma, anchor, cats, fakeUsers);
    expect(programStore.size).toBe(DEMO_PROGRAMS.length);
  });

  it("filter program publik hanya mengizinkan status ACTIVE atau COMPLETED", () => {
    const activeWhere = buildProgramListWhere({
      status: "aktif",
      urut: "terbaru",
      halaman: 1,
    });
    const completedWhere = buildProgramListWhere({
      status: "selesai",
      urut: "terbaru",
      halaman: 1,
    });
    expect(activeWhere.status).toBe(ProgramStatus.ACTIVE);
    expect(completedWhere.status).toBe(ProgramStatus.COMPLETED);
  });
});
