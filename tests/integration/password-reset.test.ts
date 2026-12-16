import { describe, expect, it } from "vitest";
import {
  GENERIC_RESET_REQUEST_MESSAGE,
  hashPasswordResetToken,
  requestPasswordReset,
  resetPasswordWithToken,
  type PasswordResetRepository,
} from "@/features/auth/services/password-reset";
import { verifyPassword } from "@/lib/auth/password";
import { MockEmailProvider } from "@/lib/email";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

function createInMemoryResetRepo(initialUsers: {
  id: string;
  email: string;
  name: string | null;
  isActive: boolean;
}[]) {
  const users = new Map(
    initialUsers.map((u) => [
      u.id,
      { ...u, passwordHash: "old-hash", tokenVersion: 1 },
    ]),
  );
  const tokens: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    usedAt: Date | null;
  }[] = [];
  const audits: { action: string; entityId: string }[] = [];

  const repo: PasswordResetRepository = {
    async findActiveUserByEmail(email) {
      const user = [...users.values()].find(
        (u) => u.email === email && u.isActive,
      );
      return user ? { id: user.id, email: user.email, name: user.name } : null;
    },
    async replaceResetToken({ userId, tokenHash, expiresAt }) {
      for (let i = tokens.length - 1; i >= 0; i--) {
        if (tokens[i]?.userId === userId && tokens[i]?.usedAt === null) {
          tokens.splice(i, 1);
        }
      }
      tokens.push({
        id: `tok-${tokens.length + 1}`,
        userId,
        tokenHash,
        expiresAt,
        usedAt: null,
      });
    },
    async consumeTokenAndResetPassword({ tokenHash, newPasswordHash, now }) {
      const record = tokens.find((t) => t.tokenHash === tokenHash);
      const user = record ? users.get(record.userId) : undefined;
      if (
        !record ||
        !user ||
        !user.isActive ||
        record.usedAt !== null ||
        record.expiresAt <= now
      ) {
        return "INVALID_OR_EXPIRED";
      }
      record.usedAt = now;
      user.passwordHash = newPasswordHash;
      user.tokenVersion += 1;
      audits.push({ action: "USER_PASSWORD_RESET", entityId: user.id });
      return "OK";
    },
  };

  return { repo, users, tokens, audits };
}

describe("password reset flow", () => {
  it("returns generic success without leaking unregistered emails", async () => {
    const { repo, tokens } = createInMemoryResetRepo([]);
    const emailProvider = new MockEmailProvider();
    const rateLimitStore = new MemoryRateLimitStore();

    const res = await requestPasswordReset(
      { email: "tidak-terdaftar@example.org" },
      "127.0.0.1",
      { repo, emailProvider, rateLimitStore },
    );

    expect(res).toEqual({ ok: true, message: GENERIC_RESET_REQUEST_MESSAGE });
    expect(tokens).toHaveLength(0);
    expect(emailProvider.sentMessages).toHaveLength(0);
  });

  it("issues hashed token, resets password once, increments tokenVersion, and rejects reuse", async () => {
    const { repo, users, tokens, audits } = createInMemoryResetRepo([
      {
        id: "user-1",
        email: "donatur@example.org",
        name: "Donatur",
        isActive: true,
      },
    ]);
    const emailProvider = new MockEmailProvider();
    const rateLimitStore = new MemoryRateLimitStore();
    const fixedNow = new Date("2026-12-16T08:00:00.000Z");

    const reqRes = await requestPasswordReset(
      { email: "donatur@example.org" },
      "127.0.0.1",
      { repo, emailProvider, rateLimitStore, now: () => fixedNow },
    );
    expect(reqRes.ok).toBe(true);
    expect(emailProvider.sentMessages).toHaveLength(1);
    expect(tokens).toHaveLength(1);

    const match = emailProvider.sentMessages[0]?.text.match(/token=([a-f0-9]+)/);
    const rawToken = match?.[1] ?? "";
    expect(rawToken).toHaveLength(64);
    expect(tokens[0]?.tokenHash).toBe(hashPasswordResetToken(rawToken));
    expect(tokens[0]?.tokenHash).not.toBe(rawToken);

    const resetRes = await resetPasswordWithToken(
      {
        token: rawToken,
        password: "NewPassword123",
        confirmPassword: "NewPassword123",
      },
      "127.0.0.1",
      {
        repo,
        rateLimitStore,
        now: () => new Date("2026-12-16T08:10:00.000Z"),
      },
    );
    expect(resetRes.ok).toBe(true);

    const updatedUser = users.get("user-1");
    expect(updatedUser?.tokenVersion).toBe(2);
    expect(
      await verifyPassword("NewPassword123", updatedUser?.passwordHash ?? ""),
    ).toBe(true);
    expect(audits).toEqual([
      { action: "USER_PASSWORD_RESET", entityId: "user-1" },
    ]);

    // Reuse must fail
    const reuseRes = await resetPasswordWithToken(
      {
        token: rawToken,
        password: "AnotherPassword123",
        confirmPassword: "AnotherPassword123",
      },
      "127.0.0.1",
      {
        repo,
        rateLimitStore,
        now: () => new Date("2026-12-16T08:11:00.000Z"),
      },
    );
    expect(reuseRes.ok).toBe(false);
  });

  it("rejects expired reset token", async () => {
    const { repo } = createInMemoryResetRepo([
      {
        id: "user-1",
        email: "donatur@example.org",
        name: "Donatur",
        isActive: true,
      },
    ]);
    const emailProvider = new MockEmailProvider();
    const rateLimitStore = new MemoryRateLimitStore();
    const t0 = new Date("2026-12-16T08:00:00.000Z");

    await requestPasswordReset({ email: "donatur@example.org" }, "127.0.0.1", {
      repo,
      emailProvider,
      rateLimitStore,
      now: () => t0,
    });
    const rawToken =
      emailProvider.sentMessages[0]?.text.match(/token=([a-f0-9]+)/)?.[1] ??
      "";

    const expiredRes = await resetPasswordWithToken(
      {
        token: rawToken,
        password: "NewPassword123",
        confirmPassword: "NewPassword123",
      },
      "127.0.0.1",
      {
        repo,
        rateLimitStore,
        now: () => new Date("2026-12-16T08:31:00.000Z"),
      },
    );
    expect(expiredRes.ok).toBe(false);
  });
});
