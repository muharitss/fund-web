import { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ForbiddenError,
  getCurrentUser,
  requireRole,
  requireUser,
  UnauthorizedError,
} from "@/lib/auth/guards";
import { sanitizeCallbackUrl } from "@/lib/validations/auth";

const { mockAuth, mockFindUnique } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockFindUnique: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: {
      findUnique: mockFindUnique,
    },
  },
}));

describe("auth guards & callbackUrl sanitization", () => {
  beforeEach(() => {
    mockAuth.mockReset();
    mockFindUnique.mockReset();
  });

  it("returns null or throws UnauthorizedError when session user is absent", async () => {
    mockAuth.mockResolvedValue(null);
    await expect(getCurrentUser()).resolves.toBeNull();
    await expect(requireUser()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("rejects inactive user sessions even when JWT exists", async () => {
    mockAuth.mockResolvedValue({
      user: { id: "u-inactive", role: Role.ADMIN, name: "Suspended", email: "s@example.com" },
    });
    mockFindUnique.mockResolvedValue({
      id: "u-inactive",
      role: Role.ADMIN,
      isActive: false,
      name: "Suspended",
      email: "s@example.com",
    });

    await expect(getCurrentUser()).resolves.toBeNull();
    await expect(requireUser()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("rejects stale JWT sessions whose tokenVersion no longer matches DB", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: "u1",
        role: Role.ADMIN,
        tokenVersion: 0,
        name: "Admin",
        email: "a@example.com",
      },
    });
    mockFindUnique.mockResolvedValue({
      id: "u1",
      role: Role.ADMIN,
      isActive: true,
      tokenVersion: 1,
      name: "Admin",
      email: "a@example.com",
    });

    await expect(getCurrentUser()).resolves.toBeNull();
    await expect(requireUser()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("enforces fresh DB roles via requireRole(...roles)", async () => {
    const sessionUser = {
      id: "u1",
      role: Role.USER,
      name: "Donatur",
      email: "d@example.com",
    };
    mockAuth.mockResolvedValue({ user: sessionUser });
    mockFindUnique.mockResolvedValue({
      ...sessionUser,
      isActive: true,
    });

    await expect(requireUser()).resolves.toEqual(sessionUser);
    await expect(requireRole(Role.ADMIN)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(requireRole(Role.USER, Role.ADMIN)).resolves.toEqual(
      sessionUser,
    );
  });

  it("rejects external or protocol-relative callbackUrl", () => {
    expect(sanitizeCallbackUrl("/akun/riwayat?page=2")).toBe(
      "/akun/riwayat?page=2",
    );
    expect(sanitizeCallbackUrl("https://evil.example/phish")).toBe("/akun");
    expect(sanitizeCallbackUrl("//evil.example/phish")).toBe("/akun");
    expect(sanitizeCallbackUrl("/\\evil.example")).toBe("/akun");
    expect(sanitizeCallbackUrl("javascript:alert(1)")).toBe("/akun");
    expect(sanitizeCallbackUrl(undefined, "/")).toBe("/");
  });
});
