import { Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_FEATURE_AVAILABILITY,
  getAccountDashboardData,
  getRoleShortcuts,
  type AccountDashboardDeps,
} from "@/features/account/services/get-account-dashboard";

import {
  canApplyAsFundraiser,
  canApplyAsOrganizer,
  resolveAccountViewKind,
} from "@/features/account/services/get-account-role-context";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

function makeDeps(overrides: Partial<AccountDashboardDeps> = {}): AccountDashboardDeps {
  return {
    findUser: vi.fn(async (id: string) => ({
      id,
      name: "Ahmad",
      email: "ahmad@example.com",
      image: null,
      role: Role.USER,
      isActive: true,
    })),
    getSummary: vi.fn(async () => ({
      donationPaidTotal: "150000",
      donationPaidCount: 2,
      supportedProgramsCount: 2,
      lastDonationAt: new Date("2026-12-10T00:00:00Z"),
      zakatPaidTotal: "50000",
      zakatPaidCount: 1,
    })),
    getRecentActivity: vi.fn(async () => []),
    getRecommendations: vi.fn(async () => []),
    getWhatsappNumber: vi.fn(async () => "081234567890"),
    availability: DEFAULT_FEATURE_AVAILABILITY,
    ...overrides,
  };
}

describe("account dashboard integration", () => {
  it("returns guest state without querying any user data when unauthenticated", async () => {
    const deps = makeDeps();
    const data = await getAccountDashboardData(null, deps);

    expect(data).toEqual({
      kind: "guest",
      whatsappHref: "https://wa.me/6281234567890",
      aiAvailable: false,
    });
    expect(deps.findUser).not.toHaveBeenCalled();
    expect(deps.getSummary).not.toHaveBeenCalled();
    expect(deps.getRecentActivity).not.toHaveBeenCalled();
    expect(deps.getRecommendations).not.toHaveBeenCalled();
  });

  it("falls back to guest state if authenticated user record is missing or inactive", async () => {
    const deps = makeDeps({
      findUser: vi.fn(async () => ({
        id: "u1",
        name: "Nonaktif",
        email: "nonaktif@example.com",
        image: null,
        role: Role.USER,
        isActive: false,
      })),
      getWhatsappNumber: vi.fn(async () => null),
    });

    const data = await getAccountDashboardData(
      { id: "u1", role: Role.USER, name: "Nonaktif", email: "nonaktif@example.com" },
      deps,
    );

    expect(data).toEqual({
      kind: "guest",
      whatsappHref: null,
      aiAvailable: false,
    });
    expect(deps.getSummary).not.toHaveBeenCalled();
  });

  it("returns authenticated dashboard with role-appropriate shortcuts only", async () => {
    const adminDeps = makeDeps({
      findUser: vi.fn(async () => ({
        id: "admin_1",
        name: "Admin",
        email: "admin@example.com",
        image: null,
        role: Role.ADMIN,
        isActive: true,
      })),
    });

    const adminData = await getAccountDashboardData(
      { id: "admin_1", role: Role.ADMIN, name: "Admin", email: "admin@example.com" },
      adminDeps,
    );

    expect(adminData.kind).toBe("authenticated");
    if (adminData.kind === "authenticated") {
      expect(adminData.roleShortcuts).toEqual([
        { label: "Dashboard Admin", href: "/admin", role: Role.ADMIN },
      ]);
      expect(adminData.whatsappHref).toBe("https://wa.me/6281234567890");
    }

    expect(getRoleShortcuts(Role.USER)).toEqual([]);
    expect(
      getRoleShortcuts(Role.ORGANIZER, {
        adminDashboard: true,
        organizerDashboard: true,
        fundraiserDashboard: true,
        aiAssistant: false,
      }),
    ).toEqual([
      { label: "Dashboard Organizer", href: "/organizer", role: Role.ORGANIZER },
    ]);
    expect(
      getRoleShortcuts(Role.FUNDRAISER, {
        adminDashboard: true,
        organizerDashboard: true,
        fundraiserDashboard: true,
        aiAssistant: false,
      }),
    ).toEqual([
      {
        label: "Dashboard Fundraiser",
        href: "/akun/fundraiser",
        role: Role.FUNDRAISER,
      },
    ]);
  });

  it("enforces role policy for registration eligibility and account view selection", () => {
    expect(canApplyAsOrganizer(Role.ADMIN)).toBe(false);
    expect(canApplyAsFundraiser(Role.ADMIN)).toBe(false);
    expect(
      resolveAccountViewKind({
        role: Role.ADMIN,
        hasActiveOrganizerAccess: true,
        hasActiveFundraiserProfile: true,
      }),
    ).toBe("admin");

    expect(canApplyAsOrganizer(Role.ORGANIZER)).toBe(true);
    expect(canApplyAsFundraiser(Role.ORGANIZER)).toBe(true);
    expect(
      resolveAccountViewKind({
        role: Role.ORGANIZER,
        hasActiveOrganizerAccess: false,
        hasActiveFundraiserProfile: false,
      }),
    ).toBe("organizer");
    expect(
      resolveAccountViewKind({
        role: Role.USER,
        hasActiveOrganizerAccess: true,
        hasActiveFundraiserProfile: false,
      }),
    ).toBe("organizer");

    expect(canApplyAsOrganizer(Role.FUNDRAISER)).toBe(true);
    expect(canApplyAsFundraiser(Role.FUNDRAISER)).toBe(true);
    expect(
      resolveAccountViewKind({
        role: Role.FUNDRAISER,
        hasActiveOrganizerAccess: false,
        hasActiveFundraiserProfile: false,
      }),
    ).toBe("fundraiser");
    expect(
      resolveAccountViewKind({
        role: Role.USER,
        hasActiveOrganizerAccess: false,
        hasActiveFundraiserProfile: true,
      }),
    ).toBe("fundraiser");

    expect(canApplyAsOrganizer(Role.USER)).toBe(true);
    expect(canApplyAsFundraiser(Role.USER)).toBe(true);
    expect(
      resolveAccountViewKind({
        role: Role.USER,
        hasActiveOrganizerAccess: false,
        hasActiveFundraiserProfile: false,
      }),
    ).toBe("user");
  });
});
