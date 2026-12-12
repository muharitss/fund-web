import { Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  changeUserRole,
  type ChangeRoleRepository,
} from "@/features/users/services/change-role";
import {
  setUserActiveStatus,
  type SetActiveRepository,
} from "@/features/users/services/set-active";

const ADMIN = { id: "admin-1", role: Role.ADMIN, name: "Admin", email: "a@test.com" };
const USER = { id: "user-1", role: Role.USER, name: "User", email: "u@test.com" };

describe("Admin user management security rules", () => {
  it("blocks non-admin and self-demote / self-deactivate", async () => {
    const roleRepo: ChangeRoleRepository = {
      findTarget: vi.fn(),
      findActorPasswordHash: vi.fn(),
      applyRoleChangeInTx: vi.fn(),
    };
    const activeRepo: SetActiveRepository = {
      findTarget: vi.fn(),
      applyStatusInTx: vi.fn(),
    };

    expect(
      await changeUserRole(
        USER,
        { userId: "u2", newRole: Role.ADMIN, reason: "Ubah jadi admin secara ilegal" },
        {},
        { repo: roleRepo },
      ),
    ).toMatchObject({ ok: false, statusCode: 403 });

    expect(
      await changeUserRole(
        ADMIN,
        { userId: "admin-1", newRole: Role.USER, reason: "Turunkan diri sendiri" },
        {},
        { repo: roleRepo },
      ),
    ).toMatchObject({ ok: false, statusCode: 409 });

    expect(
      await setUserActiveStatus(
        ADMIN,
        { userId: "admin-1", isActive: false, reason: "Nonaktifkan diri sendiri" },
        {},
        { repo: activeRepo },
      ),
    ).toMatchObject({ ok: false, statusCode: 409 });
  });

  it("prevents demoting or deactivating the last active admin", async () => {
    const roleRepo: ChangeRoleRepository = {
      findTarget: async () => ({
        id: "admin-2",
        role: Role.ADMIN,
        isActive: true,
        hasApprovedOrganizer: false,
        hasFundraiserProfile: false,
      }),
      findActorPasswordHash: async () => "hashed",
      applyRoleChangeInTx: async () => ({
        ok: false,
        statusCode: 409,
        message: "Tidak dapat menurunkan admin aktif terakhir.",
      }),
    };

    const res = await changeUserRole(
      ADMIN,
      { userId: "admin-2", newRole: Role.USER, reason: "Tidak lagi menjabat admin" },
      {},
      { repo: roleRepo },
    );
    expect(res).toMatchObject({ ok: false, statusCode: 409 });
  });

  it("requires admin password confirmation when promoting to ADMIN and warns on manual ORGANIZER", async () => {
    const applyRoleChangeInTx = vi.fn().mockResolvedValue({ ok: true });
    const roleRepo: ChangeRoleRepository = {
      findTarget: async () => ({
        id: "user-2",
        role: Role.USER,
        isActive: true,
        hasApprovedOrganizer: false,
        hasFundraiserProfile: false,
      }),
      findActorPasswordHash: async () => "valid-hash",
      applyRoleChangeInTx,
    };

    const missingPw = await changeUserRole(
      ADMIN,
      { userId: "user-2", newRole: Role.ADMIN, reason: "Promosi menjadi admin cadangan" },
      {},
      { repo: roleRepo },
    );
    expect(missingPw).toMatchObject({ ok: false, statusCode: 400 });

    const wrongPw = await changeUserRole(
      ADMIN,
      {
        userId: "user-2",
        newRole: Role.ADMIN,
        reason: "Promosi menjadi admin cadangan",
        adminPassword: "salah",
      },
      {},
      { repo: roleRepo, verifyPasswordFn: async () => false },
    );
    expect(wrongPw).toMatchObject({ ok: false, statusCode: 403 });

    const okAdmin = await changeUserRole(
      ADMIN,
      {
        userId: "user-2",
        newRole: Role.ADMIN,
        reason: "Promosi menjadi admin cadangan",
        adminPassword: "benar",
      },
      {},
      { repo: roleRepo, verifyPasswordFn: async () => true },
    );
    expect(okAdmin).toEqual({ ok: true, warning: undefined });

    const manualOrg = await changeUserRole(
      ADMIN,
      {
        userId: "user-2",
        newRole: Role.ORGANIZER,
        reason: "Penyesuaian manual peran mitra",
      },
      {},
      { repo: roleRepo },
    );
    expect(manualOrg.ok).toBe(true);
    if (manualOrg.ok) {
      expect(manualOrg.warning).toContain("belum terverifikasi");
    }
  });
});
