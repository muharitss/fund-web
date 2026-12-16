import { Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  authenticateCredentials,
  registerUser,
  type AuthRepository,
  type AuthUserRecord,
} from "@/features/auth/services/auth-service";
import { hashPassword } from "@/lib/auth/password";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({
  prisma: {},
}));

function createInMemoryRepo(initial: AuthUserRecord[] = []): AuthRepository {
  const users = [...initial];
  return {
    async findUserByEmail(email) {
      return users.find((u) => u.email === email) ?? null;
    },
    async createUser(data) {
      const created: AuthUserRecord = {
        id: `user_${users.length + 1}`,
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role,
        isActive: true,
      };
      users.push(created);
      return {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
      };
    },
  };
}

describe("auth service integration", () => {
  it("registers user with hashed password and ignores any client-supplied role", async () => {
    const repo = createInMemoryRepo();
    const store = new MemoryRateLimitStore();

    const result = await registerUser(
      {
        name: "Budi Santoso",
        email: "Budi@Example.com",
        password: "Password1",
        confirmPassword: "Password1",
        role: "ADMIN",
      },
      "127.0.0.1",
      { repo, rateLimitStore: store },
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.user.role).toBe(Role.USER);
      expect(result.user.email).toBe("budi@example.com");
      const saved = await repo.findUserByEmail("budi@example.com");
      expect(saved?.passwordHash).toMatch(/^\$2[aby]\$12\$/);
      expect(saved?.passwordHash).not.toBe("Password1");
    }

    const duplicate = await registerUser(
      {
        name: "Budi Lain",
        email: "budi@example.com",
        password: "Password1",
        confirmPassword: "Password1",
      },
      "127.0.0.1",
      { repo, rateLimitStore: store },
    );
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) {
      expect(duplicate.message).not.toContain("sudah terdaftar");
    }
  });

  it("blocks inactive users and enforces login rate limiting", async () => {
    const passwordHash = await hashPassword("Password1");
    const repo = createInMemoryRepo([
      {
        id: "u-active",
        name: "Aktif",
        email: "aktif@example.com",
        passwordHash,
        role: Role.USER,
        isActive: true,
      },
      {
        id: "u-disabled",
        name: "Nonaktif",
        email: "nonaktif@example.com",
        passwordHash,
        role: Role.USER,
        isActive: false,
      },
    ]);
    const store = new MemoryRateLimitStore();

    const inactiveAttempt = await authenticateCredentials(
      { email: "nonaktif@example.com", password: "Password1" },
      "10.0.0.1",
      { repo, rateLimitStore: store },
    );
    expect(inactiveAttempt).toEqual({
      ok: false,
      reason: "INVALID_CREDENTIALS",
    });

    for (let i = 0; i < 5; i++) {
      const fail = await authenticateCredentials(
        { email: "aktif@example.com", password: "WrongPassword1" },
        "10.0.0.2",
        { repo, rateLimitStore: store },
      );
      expect(fail).toEqual({ ok: false, reason: "INVALID_CREDENTIALS" });
    }

    const rateLimited = await authenticateCredentials(
      { email: "aktif@example.com", password: "Password1" },
      "10.0.0.2",
      { repo, rateLimitStore: store },
    );
    expect(rateLimited).toEqual({ ok: false, reason: "RATE_LIMITED" });

    const validLogin = await authenticateCredentials(
      { email: "aktif@example.com", password: "Password1" },
      "10.0.0.3",
      { repo, rateLimitStore: store },
    );
    expect(validLogin).toEqual({
      ok: true,
      user: {
        id: "u-active",
        name: "Aktif",
        email: "aktif@example.com",
        role: Role.USER,
        tokenVersion: 0,
      },
    });
  });

  it("handles P2002 race condition, keeps register quota intact on invalid input, and caps login per IP", async () => {
    const store = new MemoryRateLimitStore();
    const raceRepo: AuthRepository = {
      findUserByEmail: async () => null,
      createUser: async () => {
        const err = new Error("Unique constraint failed") as Error & { code: string };
        err.code = "P2002";
        throw err;
      },
    };

    for (let i = 0; i < 4; i++) {
      const invalidInput = await registerUser(
        {
          name: "A",
          email: "bad",
          password: "short",
          confirmPassword: "diff",
        },
        "10.0.0.50",
        { repo: raceRepo, rateLimitStore: store },
      );
      expect(invalidInput.ok).toBe(false);
    }

    const raceResult = await registerUser(
      {
        name: "Budi Race",
        email: "race@example.com",
        password: "Password1",
        confirmPassword: "Password1",
      },
      "10.0.0.50",
      { repo: raceRepo, rateLimitStore: store },
    );
    expect(raceResult).toEqual({
      ok: false,
      message: "Pendaftaran tidak dapat diproses dengan email tersebut.",
    });

    vi.stubEnv("RATE_LIMIT_LOGIN_IP_MAX", "4");
    const emptyRepo = createInMemoryRepo();
    try {
      for (let i = 0; i < 4; i++) {
        const res = await authenticateCredentials(
          { email: `user${i}@example.com`, password: "Password1" },
          "10.0.0.99",
          { repo: emptyRepo, rateLimitStore: store },
        );
        expect(res).toEqual({ ok: false, reason: "INVALID_CREDENTIALS" });
      }
      const sprayed = await authenticateCredentials(
        { email: "another@example.com", password: "Password1" },
        "10.0.0.99",
        { repo: emptyRepo, rateLimitStore: store },
      );
      expect(sprayed).toEqual({ ok: false, reason: "RATE_LIMITED" });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("does not burn login-ip quota on successful logins while still blocking repeated failures from the same IP", async () => {
    const passwordHash = await hashPassword("Password1");
    const repo = createInMemoryRepo([
      {
        id: "u-ok",
        name: "Valid",
        email: "valid@example.com",
        passwordHash,
        role: Role.USER,
        isActive: true,
      },
    ]);
    const store = new MemoryRateLimitStore();

    vi.stubEnv("RATE_LIMIT_LOGIN_IP_MAX", "3");
    try {
      for (let i = 0; i < 6; i++) {
        const res = await authenticateCredentials(
          { email: "valid@example.com", password: "Password1" },
          "10.0.0.77",
          { repo, rateLimitStore: store },
        );
        expect(res.ok).toBe(true);
      }

      for (let i = 0; i < 3; i++) {
        const fail = await authenticateCredentials(
          { email: `miss${i}@example.com`, password: "Password1" },
          "10.0.0.77",
          { repo, rateLimitStore: store },
        );
        expect(fail).toEqual({ ok: false, reason: "INVALID_CREDENTIALS" });
      }

      const blocked = await authenticateCredentials(
        { email: "valid@example.com", password: "Password1" },
        "10.0.0.77",
        { repo, rateLimitStore: store },
      );
      expect(blocked).toEqual({ ok: false, reason: "RATE_LIMITED" });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
