import { PrayerStatus, ProgramCategoryType, ProgramStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  togglePrayerAmen,
  type AmenRepository,
} from "@/features/prayers/services/amen-prayer";
import {
  listUserBookmarkedPrograms,
  toggleProgramBookmark,
  type BookmarkRepository,
} from "@/features/programs/services/bookmark-program";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

describe("prayer amen & program bookmark integration", () => {
  it("rejects PENDING/REJECTED prayers and deduplicates/toggles APPROVED prayer amen", async () => {
    const state = {
      prayers: new Map<string, { status: PrayerStatus; amenCount: number }>([
        ["p-pending", { status: PrayerStatus.PENDING, amenCount: 0 }],
        ["p-rejected", { status: PrayerStatus.REJECTED, amenCount: 0 }],
        ["p-approved", { status: PrayerStatus.APPROVED, amenCount: 0 }],
      ]),
      amens: new Set<string>(),
    };

    const repo: AmenRepository = {
      async toggleApprovedPrayerAmen({ prayerId, userId, visitorHash }) {
        const prayer = state.prayers.get(prayerId);
        if (!prayer) return { status: "NOT_FOUND" };
        if (prayer.status !== PrayerStatus.APPROVED) {
          return { status: "NOT_APPROVED" };
        }
        const actorKey = `${prayerId}:${userId ?? visitorHash}`;
        if (state.amens.has(actorKey)) {
          state.amens.delete(actorKey);
          prayer.amenCount = Math.max(0, prayer.amenCount - 1);
          return { status: "OK", amened: false, amenCount: prayer.amenCount };
        }
        state.amens.add(actorKey);
        prayer.amenCount += 1;
        return { status: "OK", amened: true, amenCount: prayer.amenCount };
      },
    };
    const rateLimitStore = new MemoryRateLimitStore();

    const pendingRes = await togglePrayerAmen(
      {
        prayerId: "p-pending",
        userId: "user-1",
        visitorHash: null,
        clientIp: "127.0.0.1",
      },
      { repo, rateLimitStore },
    );
    expect(pendingRes.ok).toBe(false);

    const rejectedRes = await togglePrayerAmen(
      {
        prayerId: "p-rejected",
        userId: null,
        visitorHash: "vhash-1",
        clientIp: "127.0.0.1",
      },
      { repo, rateLimitStore },
    );
    expect(rejectedRes.ok).toBe(false);

    const amen1 = await togglePrayerAmen(
      {
        prayerId: "p-approved",
        userId: "user-1",
        visitorHash: null,
        clientIp: "127.0.0.1",
      },
      { repo, rateLimitStore },
    );
    expect(amen1).toEqual({ ok: true, amened: true, amenCount: 1 });

    // Second user increments to 2
    const amen2 = await togglePrayerAmen(
      {
        prayerId: "p-approved",
        userId: null,
        visitorHash: "vhash-2",
        clientIp: "127.0.0.1",
      },
      { repo, rateLimitStore },
    );
    expect(amen2).toEqual({ ok: true, amened: true, amenCount: 2 });

    // First user toggles off -> drops back to 1 (never duplicates)
    const unamen1 = await togglePrayerAmen(
      {
        prayerId: "p-approved",
        userId: "user-1",
        visitorHash: null,
        clientIp: "127.0.0.1",
      },
      { repo, rateLimitStore },
    );
    expect(unamen1).toEqual({ ok: true, amened: false, amenCount: 1 });
  });

  it("toggles and lists persistent program bookmarks for authenticated user", async () => {
    const bookmarks = new Map<string, string>();
    const repo: BookmarkRepository = {
      async findPublicProgram(programId) {
        return programId === "prog-1" ? { id: "prog-1" } : null;
      },
      async findBookmark(userId, programId) {
        const id = bookmarks.get(`${userId}:${programId}`);
        return id ? { id } : null;
      },
      async createBookmark(userId, programId) {
        bookmarks.set(`${userId}:${programId}`, `bm-${userId}-${programId}`);
      },
      async deleteBookmark(id) {
        for (const [key, value] of bookmarks.entries()) {
          if (value === id) bookmarks.delete(key);
        }
      },
      async listBookmarkedPrograms(userId) {
        if (!bookmarks.has(`${userId}:prog-1`)) return [];
        return [
          {
            program: {
              id: "prog-1",
              slug: "wakaf-sumur",
              title: "Wakaf Sumur Bersih",
              summary: "Air bersih untuk pelosok",
              coverImageUrl: "https://example.org/cover.jpg",
              targetAmount: { toString: () => "10000000" },
              collectedAmount: { toString: () => "2500000" },
              donorCount: 10,
              status: ProgramStatus.ACTIVE,
              endDate: null,
              publishedAt: new Date("2026-12-01T00:00:00.000Z"),
              category: {
                id: "cat-1",
                slug: "wakaf",
                name: "Wakaf",
                type: ProgramCategoryType.WAKAF,
              },
            },
          },
        ];
      },
    };

    const addRes = await toggleProgramBookmark("user-1", "prog-1", repo);
    expect(addRes).toEqual({ ok: true, bookmarked: true });

    const saved = await listUserBookmarkedPrograms("user-1", repo);
    expect(saved).toHaveLength(1);
    expect(saved[0]?.slug).toBe("wakaf-sumur");

    const removeRes = await toggleProgramBookmark("user-1", "prog-1", repo);
    expect(removeRes).toEqual({ ok: true, bookmarked: false });

    const savedAfter = await listUserBookmarkedPrograms("user-1", repo);
    expect(savedAfter).toHaveLength(0);
  });
});
