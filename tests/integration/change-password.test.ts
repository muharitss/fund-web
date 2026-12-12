import { describe, expect, it, vi } from "vitest";
import {
  changeUserPassword,
  type ChangePasswordRepository,
} from "@/features/users/services/change-password";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("changeUserPassword integration", () => {
  it("verifies old password, hashes new password, logs audit without secret, and enforces rate limit", async () => {
    let storedHash = await hashPassword("OldPass123");
    const auditPayloads: Array<{ userId: string; ip: string; newPasswordHash: string }> =
      [];

    const repo: ChangePasswordRepository = {
      async findUserAuth(userId) {
        return {
          id: userId,
          passwordHash: storedHash,
          isActive: true,
        };
      },
      async applyPasswordChange({ userId, newPasswordHash, ip }) {
        storedHash = newPasswordHash;
        auditPayloads.push({ userId, ip, newPasswordHash });
      },
    };

    const store = new MemoryRateLimitStore();

    const wrongOld = await changeUserPassword(
      "user_1",
      {
        currentPassword: "WrongPassword1",
        newPassword: "NewPass123",
        confirmNewPassword: "NewPass123",
      },
      "127.0.0.1",
      { repo, rateLimitStore: store },
    );
    expect(wrongOld.ok).toBe(false);
    if (!wrongOld.ok) {
      expect(wrongOld.fieldErrors?.currentPassword).toBeDefined();
    }

    const ok = await changeUserPassword(
      "user_1",
      {
        currentPassword: "OldPass123",
        newPassword: "NewPass123",
        confirmNewPassword: "NewPass123",
      },
      "127.0.0.1",
      { repo, rateLimitStore: store },
    );
    expect(ok).toEqual({ ok: true });
    expect(await verifyPassword("NewPass123", storedHash)).toBe(true);
    expect(await verifyPassword("OldPass123", storedHash)).toBe(false);
    expect(auditPayloads).toHaveLength(1);
    expect(auditPayloads[0]?.userId).toBe("user_1");

    // Habiskan sisa kuota (total 5 kali dalam 15 menit)
    for (let i = 0; i < 3; i++) {
      await changeUserPassword(
        "user_1",
        {
          currentPassword: "Wrong",
          newPassword: "NewPass456",
          confirmNewPassword: "NewPass456",
        },
        "127.0.0.1",
        { repo, rateLimitStore: store },
      );
    }

    const blocked = await changeUserPassword(
      "user_1",
      {
        currentPassword: "NewPass123",
        newPassword: "NewPass789",
        confirmNewPassword: "NewPass789",
      },
      "127.0.0.1",
      { repo, rateLimitStore: store },
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.message).toContain("Terlalu banyak");
    }
  });
});
