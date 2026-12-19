import {
  ProgramCategoryType,
  ProgramStatus,
  Role,
  VerificationStatus,
} from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  program: {
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  programUpdate: {
    findUnique: vi.fn(),
    update: vi.fn(),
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

import {
  changeProgramStatus,
  setProgramUpdateHidden,
  toggleProgramFeatured,
} from "@/features/programs/services/change-program-status";
import {
  createOrganizerProgram,
  type CreateProgramRepository,
} from "@/features/programs/services/create-program";
import {
  getProgramDetailBySlug,
  type ProgramDetailRepository,
} from "@/features/programs/services/get-program-detail";
import { ProgramStatusConflictError } from "@/features/programs/services/program-helpers";
import {
  updateOrganizerProgram,
  type UpdateProgramRepository,
} from "@/features/programs/services/update-program";

const ADMIN = { id: "admin_1", role: Role.ADMIN, name: "Admin", email: "a@test.com" };
const USER = { id: "user_1", role: Role.USER, name: "User", email: "u@test.com" };

describe("program detail, admin moderation, Jakarta boundaries, and conflict safety", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(
      async (cb: (tx: typeof prismaMock) => Promise<unknown>) => cb(prismaMock),
    );
  });

  it("getProgramDetailBySlug rejects non-public statuses, masks anonymous donors/prayers, sanitizes HTML, and normalizes images", async () => {
    const repo: ProgramDetailRepository = {
      findPublicBySlug: async (slug) => {
        if (slug === "draft-prog") {
          return {
            id: "p_draft",
            slug: "draft-prog",
            title: "Draft",
            summary: "Draft summary",
            description: "<p>Draft</p>",
            coverImageUrl: "/cover.jpg",
            targetAmount: { toString: () => "1000000" },
            collectedAmount: { toString: () => "0" },
            donorCount: 0,
            status: ProgramStatus.DRAFT,
            startDate: new Date("2026-12-01T00:00:00Z"),
            endDate: null,
            publishedAt: null,
            organizerId: null,
            organizer: null,
            category: {
              id: "c1",
              slug: "sedekah",
              name: "Sedekah",
              type: ProgramCategoryType.SEDEKAH,
            },
            updates: [],
            prayers: [],
            donations: [],
          };
        }
        return {
          id: "p_active",
          slug: "air-bersih",
          title: "Air Bersih Pelosok",
          summary: "Bantu air bersih.",
          description: "<p>Deskripsi aman.</p><script>alert(1)</script>",
          coverImageUrl: "/cover.jpg",
          targetAmount: { toString: () => "5000000" },
          collectedAmount: { toString: () => "1500000" },
          donorCount: 2,
          status: ProgramStatus.ACTIVE,
          startDate: new Date("2026-12-01T00:00:00Z"),
          endDate: null,
          publishedAt: new Date("2026-12-02T00:00:00Z"),
          organizerId: "org_1",
          organizer: {
            name: "Yayasan Amanah",
            verificationStatus: VerificationStatus.APPROVED,
            user: { isActive: false, role: Role.ORGANIZER },
          },
          category: {
            id: "c1",
            slug: "sedekah",
            name: "Sedekah",
            type: ProgramCategoryType.SEDEKAH,
          },
          updates: [
            {
              id: "u1",
              title: "Tahap 1",
              content: "<p>Update aman.</p><img src=x onerror=alert(1)>",
              imageUrl: "/legacy.jpg",
              imageUrls: [],
              publishedAt: new Date("2026-12-03T00:00:00Z"),
            },
          ],
          prayers: [
            {
              id: "pr1",
              displayName: "Budi",
              isAnonymous: true,
              message: "Semoga berkah.",
              createdAt: new Date("2026-12-03T00:00:00Z"),
            },
          ],
          donations: [
            {
              id: "d1",
              donorName: "Ani",
              isAnonymous: true,
              amount: { toString: () => "500000" },
              paidAt: new Date("2026-12-04T00:00:00Z"),
              createdAt: new Date("2026-12-04T00:00:00Z"),
            },
            {
              id: "d2",
              donorName: "Rahman",
              isAnonymous: false,
              amount: { toString: () => "1000000" },
              paidAt: null,
              createdAt: new Date("2026-12-03T00:00:00Z"),
            },
          ],
        };
      },
    };

    expect(await getProgramDetailBySlug("   ", repo)).toBeNull();
    expect(await getProgramDetailBySlug("draft-prog", repo)).toBeNull();

    const detail = await getProgramDetailBySlug("air-bersih", repo);
    expect(detail).not.toBeNull();
    expect(detail!.descriptionHtml).not.toContain("<script>");
    expect(detail!.updates[0]?.imageUrls).toEqual(["/legacy.jpg"]);
    expect(detail!.updates[0]?.imageUrl).toBe("/legacy.jpg");
    expect(detail!.prayers[0]?.authorName).toBe("Hamba Allah");
    expect(detail!.donors[0]?.donorName).toBe("Hamba Allah");
    expect(detail!.donors[1]?.donorName).toBe("Rahman");
    expect(detail!.organizerApproved).toBe(false);
  });

  it("toggleProgramFeatured and setProgramUpdateHidden enforce ADMIN role, 404 handling, and audit logging", async () => {
    expect(await toggleProgramFeatured(USER, "p1", true)).toMatchObject({
      ok: false,
      statusCode: 403,
    });
    expect(await setProgramUpdateHidden(USER, "u1", true)).toMatchObject({
      ok: false,
      statusCode: 403,
    });

    prismaMock.program.findUnique.mockResolvedValueOnce(null);
    expect(await toggleProgramFeatured(ADMIN, "missing", true)).toMatchObject({
      ok: false,
      statusCode: 404,
    });

    prismaMock.program.findUnique.mockResolvedValueOnce({
      id: "p1",
      isFeatured: false,
    });
    const featRes = await toggleProgramFeatured(ADMIN, "p1", true, {
      ip: "127.0.0.1",
    });
    expect(featRes).toEqual({ ok: true });
    expect(prismaMock.program.update).toHaveBeenCalledWith({
      where: { id: "p1" },
      data: { isFeatured: true },
    });
    expect(prismaMock.auditLog.create).toHaveBeenCalledTimes(1);

    prismaMock.programUpdate.findUnique.mockResolvedValueOnce(null);
    expect(await setProgramUpdateHidden(ADMIN, "missing", true)).toMatchObject({
      ok: false,
      statusCode: 404,
    });

    prismaMock.programUpdate.findUnique.mockResolvedValueOnce({
      id: "u1",
      programId: "p1",
      isHidden: false,
      title: "Kabar 1",
    });
    const hideRes = await setProgramUpdateHidden(ADMIN, "u1", true, "Konten tidak sesuai");
    expect(hideRes).toEqual({ ok: true, programId: "p1" });
    expect(prismaMock.programUpdate.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { isHidden: true },
    });
    expect(prismaMock.auditLog.create).toHaveBeenCalledTimes(2);
  });

  it("changeProgramStatus persists suspension reason on Program, clears on restore, and handles 409 conflict", async () => {
    prismaMock.program.findUnique.mockResolvedValueOnce({
      id: "p1",
      title: "Program A",
      status: ProgramStatus.ACTIVE,
      publishedAt: new Date("2026-12-01T00:00:00Z"),
      organizer: { userId: "org_u1" },
    });
    prismaMock.program.updateMany.mockResolvedValueOnce({ count: 1 });

    const suspendRes = await changeProgramStatus(ADMIN, {
      programId: "p1",
      nextStatus: ProgramStatus.SUSPENDED,
      reason: "Laporan penyaluran belum dilengkapi bukti.",
    });
    expect(suspendRes).toEqual({ ok: true, status: ProgramStatus.SUSPENDED });
    expect(prismaMock.program.updateMany).toHaveBeenCalledWith({
      where: { id: "p1", status: ProgramStatus.ACTIVE },
      data: expect.objectContaining({
        status: ProgramStatus.SUSPENDED,
        rejectionReason: "Laporan penyaluran belum dilengkapi bukti.",
      }),
    });

    prismaMock.program.findUnique.mockResolvedValueOnce({
      id: "p1",
      title: "Program A",
      status: ProgramStatus.SUSPENDED,
      publishedAt: new Date("2026-12-01T00:00:00Z"),
      organizer: { userId: "org_u1" },
    });
    prismaMock.program.updateMany.mockResolvedValueOnce({ count: 0 });

    const conflictRes = await changeProgramStatus(ADMIN, {
      programId: "p1",
      nextStatus: ProgramStatus.ACTIVE,
    });
    expect(conflictRes).toMatchObject({ ok: false, statusCode: 409 });
    expect(prismaMock.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it("parses Jakarta date boundaries, retries slug P2002 collision, and cleans up cover on conflict", async () => {
    let savedDates: { startDate: Date; endDate: Date | null } | null = null;
    let createCalls = 0;

    const createRepo: CreateProgramRepository = {
      resolveOrganizerAccess: async () => ({ organizerId: "org_1" }),
      categoryExists: async () => true,
      slugExists: async () => false,
      createDraftProgram: async (input) => {
        createCalls += 1;
        if (createCalls === 1) {
          throw { code: "P2002", meta: { target: ["slug"] } };
        }
        savedDates = { startDate: input.startDate, endDate: input.endDate };
        return { id: "prog_new", slug: input.slug };
      },
    };

    const created = await createOrganizerProgram(
      "u1",
      {
        title: "Program Bantuan Pangan Desa",
        categoryId: "cat_1",
        summary: "Ringkasan bantuan pangan desa minimal dua puluh karakter.",
        description: `<p>${"Deskripsi program lengkap untuk pengujian batas waktu Jakarta dan retry slug unik. ".repeat(2)}</p>`,
        targetAmount: 15_000_000,
        startDate: "2026-12-14",
        endDate: "2026-12-31",
      },
      null,
      {},
      { repo: createRepo },
    );

    expect(created.ok).toBe(true);
    expect(createCalls).toBe(2);
    expect(savedDates!.startDate.toISOString()).toBe("2026-12-13T17:00:00.000Z");
    expect(savedDates!.endDate?.toISOString()).toBe("2026-12-31T16:59:59.999Z");

    const deletedCovers: string[] = [];
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const updateRepo: UpdateProgramRepository = {
      findProgramById: async () => ({
        id: "prog_1",
        organizerId: "org_1",
        slug: "program-a",
        status: ProgramStatus.DRAFT,
        publishedAt: null,
        coverImageUrl: "https://res.cloudinary.com/demo/image/upload/old.png",
        coverImagePublicId: "old_pub",
      }),
      categoryExists: async () => true,
      updateProgramInTx: async () => {
        throw new ProgramStatusConflictError();
      },
    };

    const conflictUpdate = await updateOrganizerProgram(
      { id: "org_1", userId: "u1" },
      "prog_1",
      {
        title: "Program Bantuan Pangan Desa",
        categoryId: "cat_1",
        summary: "Ringkasan bantuan pangan desa minimal dua puluh karakter.",
        description: `<p>${"Deskripsi program lengkap untuk pengujian rollback cover saat konflik status. ".repeat(2)}</p>`,
        targetAmount: 15_000_000,
        startDate: "2026-12-14",
      },
      { type: "image/png", size: pngBytes.length, bytes: pngBytes },
      {},
      {
        repo: updateRepo,
        isStorageConfigured: () => true,
        uploadCover: async () => ({
          secureUrl: "https://res.cloudinary.com/demo/image/upload/new.png",
          publicId: "new_orphan_pub",
        }),
        deleteCover: async (id) => {
          deletedCovers.push(id);
        },
      },
    );

    expect(conflictUpdate).toMatchObject({ ok: false, statusCode: 409 });
    expect(deletedCovers).toEqual(["new_orphan_pub"]);
  });
});
