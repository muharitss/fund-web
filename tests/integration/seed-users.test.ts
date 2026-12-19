import { Role, VerificationStatus, type PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { describe, expect, it } from "vitest";
import { assertSeedAllowed, getDemoPassword, getSeedAnchorDate } from "../../prisma/seed/helpers";
import { DEMO_USERS, seedUsers } from "../../prisma/seed/users";

function createInMemoryUsersPrisma() {
  const users = new Map<string, { id: string; email: string; name: string; role: Role; passwordHash: string }>();
  const profiles = new Map<string, { userId: string }>();
  const organizers = new Map<string, { id: string; userId: string; verificationStatus: VerificationStatus }>();
  const fundraisers = new Map<string, { id: string; userId: string; referralCode: string }>();
  let seq = 1;

  const client = {
    user: {
      upsert: async ({ where, update, create }: { where: { email: string }; update: { name: string; role: Role; passwordHash: string }; create: { email: string; name: string; role: Role; passwordHash: string } }) => {
        const existing = users.get(where.email);
        if (existing) {
          const next = { ...existing, ...update };
          users.set(where.email, next);
          return next;
        }
        const created = { id: `u_${seq++}`, ...create };
        users.set(where.email, created);
        return created;
      },
    },
    userProfile: {
      upsert: async ({ where }: { where: { userId: string } }) => {
        profiles.set(where.userId, { userId: where.userId });
        return { userId: where.userId };
      },
    },
    organizerProfile: {
      upsert: async ({ where, update, create }: { where: { userId: string }; update: { verificationStatus: VerificationStatus }; create: { userId: string; verificationStatus: VerificationStatus } }) => {
        const existing = organizers.get(where.userId);
        if (existing) {
          const next = { ...existing, verificationStatus: update.verificationStatus };
          organizers.set(where.userId, next);
          return next;
        }
        const created = { id: `org_${seq++}`, userId: create.userId, verificationStatus: create.verificationStatus };
        organizers.set(where.userId, created);
        return created;
      },
    },
    fundraiserProfile: {
      upsert: async ({ where, update, create }: { where: { userId: string }; update: { referralCode: string }; create: { userId: string; referralCode: string } }) => {
        const existing = fundraisers.get(where.userId);
        if (existing) {
          const next = { ...existing, referralCode: update.referralCode };
          fundraisers.set(where.userId, next);
          return next;
        }
        const created = { id: `fr_${seq++}`, userId: create.userId, referralCode: create.referralCode };
        fundraisers.set(where.userId, created);
        return created;
      },
    },
  };

  return { client: client as unknown as PrismaClient, users, organizers, fundraisers };
}

describe("seed users integration", () => {
  it("membuat jumlah user sesuai role, password ter-hash, domain .test, dan idempotent", async () => {
    const { client, users, organizers, fundraisers } = createInMemoryUsersPrisma();
    const anchor = getSeedAnchorDate(new Date("2026-12-13T00:00:00Z"));
    const demoPass = getDemoPassword({ NODE_ENV: "development" } as NodeJS.ProcessEnv);

    await seedUsers(client, anchor, demoPass);
    expect(users.size).toBe(12);
    await seedUsers(client, anchor, demoPass);
    expect(users.size).toBe(12);

    const allUsers = Array.from(users.values());
    expect(allUsers.filter((u) => u.role === Role.ADMIN)).toHaveLength(1);
    expect(allUsers.filter((u) => u.role === Role.USER)).toHaveLength(6);
    expect(allUsers.filter((u) => u.role === Role.ORGANIZER)).toHaveLength(2);
    expect(allUsers.filter((u) => u.role === Role.FUNDRAISER)).toHaveLength(3);
    expect(users.get("organizer3@demo.fundzakat.test")?.role).toBe(Role.USER);

    for (const u of allUsers) {
      expect(u.email.endsWith("@demo.fundzakat.test")).toBe(true);
      expect(u.passwordHash).not.toBe(demoPass);
      expect(await bcrypt.compare(demoPass, u.passwordHash)).toBe(true);
    }

    const orgList = Array.from(organizers.values());
    expect(orgList.filter((o) => o.verificationStatus === VerificationStatus.APPROVED)).toHaveLength(2);
    expect(orgList.filter((o) => o.verificationStatus === VerificationStatus.SUBMITTED)).toHaveLength(1);
    expect(fundraisers.size).toBe(3);
    expect(DEMO_USERS).toHaveLength(12);
  });

  it("menolak seed di production tanpa flag ALLOW_PROD_SEED=true", () => {
    expect(() =>
      assertSeedAllowed({ NODE_ENV: "production" } as NodeJS.ProcessEnv),
    ).toThrow(/ALLOW_PROD_SEED=true/);

    expect(() =>
      assertSeedAllowed({
        NODE_ENV: "production",
        ALLOW_PROD_SEED: "true",
      } as NodeJS.ProcessEnv),
    ).not.toThrow();
  });
});
