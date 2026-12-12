import { ProgramStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createDonation,
  type CreateDonationRepository,
} from "@/features/donations/services/create-donation";
import { getPrayerAuthorName } from "@/features/programs/utils/program-metrics";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("createDonation authenticated user integration", () => {
  it("attaches session userId, ignores client userId, and preserves anonymous display masking", async () => {
    const saved: Array<{
      id: string;
      orderId: string;
      userId: string | null;
      donorName: string;
      isAnonymous: boolean;
    }> = [];

    const repo: CreateDonationRepository = {
      async findProgramById() {
        return { id: "prog_1", status: ProgramStatus.ACTIVE, endDate: null };
      },
      async findByIdempotencyKey() {
        return null;
      },
      async createPendingDonation(input) {
        const row = {
          id: "don_user_1",
          orderId: input.orderId,
          userId: input.userId,
          donorName: input.donorName,
          isAnonymous: input.isAnonymous,
        };
        saved.push(row);
        return { id: row.id, orderId: row.orderId };
      },
    };

    const store = new MemoryRateLimitStore();

    const spoofAttempt = await createDonation(
      {
        programId: "prog_1",
        amount: 100_000,
        donorName: "Andi",
        donorEmail: "andi@example.com",
        isAnonymous: true,
        userId: "other_user_999",
      },
      { clientIp: "127.0.0.1", sessionUserId: "user_session_1" },
      { repo, rateLimitStore: store },
    );
    expect(spoofAttempt.ok).toBe(false);

    const valid = await createDonation(
      {
        programId: "prog_1",
        amount: 100_000,
        donorName: "Andi",
        donorEmail: "andi@example.com",
        isAnonymous: true,
      },
      { clientIp: "127.0.0.1", sessionUserId: "user_session_1" },
      { repo, rateLimitStore: store },
    );

    expect(valid.ok).toBe(true);
    expect(saved).toHaveLength(1);
    expect(saved[0]?.userId).toBe("user_session_1");
    expect(
      getPrayerAuthorName(saved[0]?.donorName, saved[0]?.isAnonymous ?? false),
    ).toBe("Hamba Allah");
  });
});
