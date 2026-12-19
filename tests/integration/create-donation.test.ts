import { PrayerStatus, ProgramStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createDonation,
  type CreateDonationRepository,
} from "@/features/donations/services/create-donation";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

function createInMemoryDonationRepo() {
  const programs = new Map([
    [
      "prog_active",
      { id: "prog_active", status: ProgramStatus.ACTIVE, endDate: null },
    ],
    [
      "prog_done",
      { id: "prog_done", status: ProgramStatus.COMPLETED, endDate: null },
    ],
    [
      "prog_expired",
      {
        id: "prog_expired",
        status: ProgramStatus.ACTIVE,
        endDate: new Date("2020-01-01T00:00:00Z"),
      },
    ],
  ]);

  const donations: Array<{
    id: string;
    orderId: string;
    idempotencyKey?: string;
    programId: string;
    userId: string | null;
    donorName: string;
    amount: number;
    isAnonymous: boolean;
    message?: string;
  }> = [];

  const prayers: Array<{
    donationId: string;
    status: PrayerStatus;
    message: string;
  }> = [];

  const repo: CreateDonationRepository = {
    async findProgramById(id) {
      return programs.get(id) ?? null;
    },
    async findByIdempotencyKey(key) {
      const hit = donations.find((d) => d.idempotencyKey === key);
      return hit
        ? {
            id: hit.id,
            orderId: hit.orderId,
            userId: hit.userId,
            programId: hit.programId,
            amount: hit.amount,
          }
        : null;
    },
    async createPendingDonation(input) {
      const id = `don_${donations.length + 1}`;
      donations.push({
        id,
        orderId: input.orderId,
        idempotencyKey: input.idempotencyKey,
        programId: input.programId,
        userId: input.userId,
        donorName: input.donorName,
        amount: input.amount,
        isAnonymous: input.isAnonymous,
        message: input.message,
      });
      if (input.message) {
        prayers.push({
          donationId: id,
          status: PrayerStatus.PENDING,
          message: input.message,
        });
      }
      return { id, orderId: input.orderId };
    },
  };

  return { repo, donations, prayers };
}

describe("createDonation guest flow integration", () => {
  it("creates PENDING guest donation + PENDING prayer and deduplicates by idempotencyKey", async () => {
    const { repo, donations, prayers } = createInMemoryDonationRepo();
    const store = new MemoryRateLimitStore();

    const first = await createDonation(
      {
        programId: "prog_active",
        amount: 50_000,
        donorName: "Siti Aminah",
        donorEmail: "siti@example.com",
        isAnonymous: false,
        message: "Semoga berkah",
      },
      { clientIp: "127.0.0.1", idempotencyKey: "key-12345678" },
      { repo, rateLimitStore: store },
    );

    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.deduplicated).toBe(false);
      expect(first.orderId).toMatch(/^DON-\d{8}-[0-9A-HJKMNP-TV-Z]{10}$/);
    }
    expect(donations).toHaveLength(1);
    expect(donations[0]?.userId).toBeNull();
    expect(prayers).toHaveLength(1);
    expect(prayers[0]?.status).toBe(PrayerStatus.PENDING);

    const duplicate = await createDonation(
      {
        programId: "prog_active",
        amount: 50_000,
        donorName: "Siti Aminah",
        donorEmail: "siti@example.com",
        isAnonymous: false,
      },
      { clientIp: "127.0.0.1", idempotencyKey: "key-12345678" },
      { repo, rateLimitStore: store },
    );

    expect(duplicate.ok).toBe(true);
    if (duplicate.ok && first.ok) {
      expect(duplicate.deduplicated).toBe(true);
      expect(duplicate.orderId).toBe(first.orderId);
    }
    expect(donations).toHaveLength(1);

    const mismatchAmount = await createDonation(
      {
        programId: "prog_active",
        amount: 75_000,
        donorName: "Siti Aminah",
        donorEmail: "siti@example.com",
        isAnonymous: false,
      },
      { clientIp: "127.0.0.1", idempotencyKey: "key-12345678" },
      { repo, rateLimitStore: store },
    );
    expect(mismatchAmount).toMatchObject({ ok: false, statusCode: 409 });

    const mismatchUser = await createDonation(
      {
        programId: "prog_active",
        amount: 50_000,
        donorName: "Siti Aminah",
        donorEmail: "siti@example.com",
        isAnonymous: false,
      },
      { clientIp: "127.0.0.1", sessionUserId: "user_other", idempotencyKey: "key-12345678" },
      { repo, rateLimitStore: store },
    );
    expect(mismatchUser).toMatchObject({ ok: false, statusCode: 409 });
  });

  it("rejects inactive or expired programs and client-supplied status fields", async () => {
    const { repo } = createInMemoryDonationRepo();
    const store = new MemoryRateLimitStore();

    const inactive = await createDonation(
      {
        programId: "prog_done",
        amount: 50_000,
        donorName: "Budi",
        donorPhone: "081234567890",
        isAnonymous: false,
      },
      { clientIp: "127.0.0.1" },
      { repo, rateLimitStore: store },
    );
    expect(inactive.ok).toBe(false);
    if (!inactive.ok) expect(inactive.statusCode).toBe(422);

    const expired = await createDonation(
      {
        programId: "prog_expired",
        amount: 50_000,
        donorName: "Budi",
        donorPhone: "081234567890",
        isAnonymous: false,
      },
      { clientIp: "127.0.0.1" },
      { repo, rateLimitStore: store },
    );
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.statusCode).toBe(422);

    const spoofed = await createDonation(
      {
        programId: "prog_active",
        amount: 50_000,
        donorName: "Budi",
        donorPhone: "081234567890",
        isAnonymous: false,
        status: "PAID",
      },
      { clientIp: "127.0.0.1" },
      { repo, rateLimitStore: store },
    );
    expect(spoofed.ok).toBe(false);
    if (!spoofed.ok) expect(spoofed.statusCode).toBe(400);
  });

  it("enforces donation creation rate limit per IP", async () => {
    const { repo } = createInMemoryDonationRepo();
    const store = new MemoryRateLimitStore();

    for (let i = 0; i < 10; i += 1) {
      const okRes = await createDonation(
        {
          programId: "prog_active",
          amount: 25_000,
          donorName: "Donatur",
          donorPhone: "081234567890",
          isAnonymous: false,
        },
        { clientIp: "10.10.10.1" },
        { repo, rateLimitStore: store },
      );
      expect(okRes.ok).toBe(true);
    }

    const blocked = await createDonation(
      {
        programId: "prog_active",
        amount: 25_000,
        donorName: "Donatur",
        donorPhone: "081234567890",
        isAnonymous: false,
      },
      { clientIp: "10.10.10.1" },
      { repo, rateLimitStore: store },
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.statusCode).toBe(429);
  });

  it("rejects donations to programs whose organizer is unverified or inactive", async () => {
    const repo: CreateDonationRepository = {
      async findProgramById() {
        return {
          id: "prog_revoked_org",
          status: ProgramStatus.ACTIVE,
          endDate: null,
          organizerId: "org_revoked",
          organizerVerifiedActive: false,
        };
      },
      async findByIdempotencyKey() {
        return null;
      },
      async createPendingDonation() {
        throw new Error("Should not create donation");
      },
    };
    const store = new MemoryRateLimitStore();

    const res = await createDonation(
      {
        programId: "prog_revoked_org",
        amount: 50_000,
        donorName: "Budi",
        donorPhone: "081234567890",
        isAnonymous: false,
      },
      { clientIp: "127.0.0.1" },
      { repo, rateLimitStore: store },
    );
    expect(res).toMatchObject({ ok: false, statusCode: 422 });
  });
});
