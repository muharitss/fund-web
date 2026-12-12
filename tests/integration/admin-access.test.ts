import { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ADMIN_NAV_ITEMS,
  getAdminRouteMeta,
} from "@/config/admin-navigation";
import {
  ForbiddenError,
  requirePageRole,
  requireRole,
  UnauthorizedError,
} from "@/lib/auth/guards";

const { mockAuth, mockFindUnique, mockRedirect } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockFindUnique: vi.fn(),
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("@/lib/auth", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: mockFindUnique },
  },
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

describe("Admin access guard & navigation", () => {
  beforeEach(() => {
    mockAuth.mockReset();
    mockFindUnique.mockReset();
    mockRedirect.mockClear();
  });

  it("redirects unauthenticated user from admin pages to /masuk", async () => {
    mockAuth.mockResolvedValue(null);
    await expect(requirePageRole("/admin", Role.ADMIN)).rejects.toThrow(
      "NEXT_REDIRECT:/masuk?callbackUrl=%2Fadmin",
    );
    await expect(requireRole(Role.ADMIN)).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("blocks non-admin roles on both page and API/action guards", async () => {
    for (const role of [Role.USER, Role.ORGANIZER, Role.FUNDRAISER]) {
      mockAuth.mockResolvedValue({ user: { id: `u-${role}`, role } });
      mockFindUnique.mockResolvedValue({
        id: `u-${role}`,
        role,
        isActive: true,
        name: "Non Admin",
        email: "user@example.com",
      });

      await expect(requirePageRole("/admin", Role.ADMIN)).rejects.toThrow(
        "NEXT_REDIRECT:/",
      );
      await expect(requireRole(Role.ADMIN)).rejects.toBeInstanceOf(ForbiddenError);
    }
  });

  it("allows active ADMIN user and computes breadcrumbs", async () => {
    mockAuth.mockResolvedValue({ user: { id: "admin-1", role: Role.ADMIN } });
    mockFindUnique.mockResolvedValue({
      id: "admin-1",
      role: Role.ADMIN,
      isActive: true,
      name: "Admin Utama",
      email: "admin@example.com",
    });

    const user = await requireRole(Role.ADMIN);
    expect(user.role).toBe(Role.ADMIN);
    expect(ADMIN_NAV_ITEMS.length).toBeGreaterThanOrEqual(14);
    expect(getAdminRouteMeta("/admin/zakat/konfigurasi").title).toBe(
      "Konfigurasi Zakat",
    );
  });
});
