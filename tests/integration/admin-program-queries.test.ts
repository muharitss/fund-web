import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  program: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  programCategory: {
    findMany: vi.fn(),
  },
  organizerProfile: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
  },
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: prismaMock,
}));

import {
  ADMIN_ORGANIZER_FILTER_LIMIT,
  listAdminPrograms,
} from "@/features/programs/services/admin-program-queries";

describe("listAdminPrograms query bounds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.program.count.mockResolvedValue(0);
    prismaMock.program.findMany.mockResolvedValue([]);
    prismaMock.programCategory.findMany.mockResolvedValue([]);
    prismaMock.organizerProfile.findMany.mockResolvedValue([
      { id: "org-1", name: "Yayasan Alpha" },
    ]);
  });

  it("bounds organizer filter query and merges selected organizerId outside the top limit", async () => {
    prismaMock.organizerProfile.findUnique.mockResolvedValueOnce({
      id: "org-deep-link",
      name: "Yayasan Zakat Nusantara",
    });

    const result = await listAdminPrograms({ organizerId: "org-deep-link" });

    expect(prismaMock.organizerProfile.findMany).toHaveBeenCalledWith({
      orderBy: { name: "asc" },
      take: ADMIN_ORGANIZER_FILTER_LIMIT,
      select: { id: true, name: true },
    });
    expect(prismaMock.organizerProfile.findUnique).toHaveBeenCalledWith({
      where: { id: "org-deep-link" },
      select: { id: true, name: true },
    });
    expect(result.organizers).toEqual([
      { id: "org-deep-link", name: "Yayasan Zakat Nusantara" },
      { id: "org-1", name: "Yayasan Alpha" },
    ]);
  });

  it("skips extra organizer lookup when selected organizerId is already in top list", async () => {
    const result = await listAdminPrograms({ organizerId: "org-1" });

    expect(prismaMock.organizerProfile.findUnique).not.toHaveBeenCalled();
    expect(result.organizers).toEqual([{ id: "org-1", name: "Yayasan Alpha" }]);
  });

  it("matches organizer name when searching programs by q", async () => {
    await listAdminPrograms({ q: "  Amanah  " });

    expect(prismaMock.program.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { title: { contains: "Amanah", mode: "insensitive" } },
            { slug: { contains: "Amanah", mode: "insensitive" } },
            { organizer: { name: { contains: "Amanah", mode: "insensitive" } } },
          ],
        },
      }),
    );
  });
});
