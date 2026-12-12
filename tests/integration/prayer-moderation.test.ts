import { DonationStatus, PrayerStatus, Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  BULK_MODERATE_MAX_ITEMS,
  bulkModeratePrayers,
  type BulkModerateRepository,
} from "@/features/prayers/services/bulk-moderate";
import {
  moderatePrayer,
  type ModeratePrayerRepository,
} from "@/features/prayers/services/moderate-prayer";
import { getPrayerAuthorName } from "@/features/programs/utils/program-metrics";

const ADMIN = { id: "admin-1", role: Role.ADMIN, name: "Admin", email: "a@test.com" };
const USER = { id: "user-1", role: Role.USER, name: "User", email: "u@test.com" };

describe("Admin prayer moderation", () => {
  it("blocks non-admin and rejects approving prayer from unpaid donation", async () => {
    const repo: ModeratePrayerRepository = {
      findById: async () => ({
        id: "pr-1",
        status: PrayerStatus.PENDING,
        donationStatus: DonationStatus.PENDING,
        programSlug: "wakaf-quran",
      }),
      updateInTx: vi.fn(),
    };

    const nonAdmin = await moderatePrayer(
      USER,
      { prayerId: "pr-1", nextStatus: PrayerStatus.APPROVED },
      {},
      { repo },
    );
    expect(nonAdmin).toMatchObject({ ok: false, statusCode: 403 });

    const unpaid = await moderatePrayer(
      ADMIN,
      { prayerId: "pr-1", nextStatus: PrayerStatus.APPROVED },
      {},
      { repo },
    );
    expect(unpaid).toMatchObject({ ok: false, statusCode: 409 });
    expect(repo.updateInTx).not.toHaveBeenCalled();
  });

  it("enforces max 50 items on bulk moderation and keeps anonymous public display", async () => {
    const bulkUpdateInTx = vi.fn().mockResolvedValue(undefined);
    const bulkRepo: BulkModerateRepository = {
      findManyByIds: async (ids) =>
        ids.map((id) => ({
          id,
          status: PrayerStatus.PENDING,
          donationStatus: DonationStatus.PAID,
          programSlug: "wakaf-quran",
        })),
      bulkUpdateInTx,
    };

    const tooMany = Array.from(
      { length: BULK_MODERATE_MAX_ITEMS + 1 },
      (_, i) => `pr-${i}`,
    );
    const overLimitRes = await bulkModeratePrayers(
      ADMIN,
      { prayerIds: tooMany, nextStatus: PrayerStatus.APPROVED },
      {},
      { repo: bulkRepo },
    );
    expect(overLimitRes).toMatchObject({ ok: false, statusCode: 400 });

    const validRes = await bulkModeratePrayers(
      ADMIN,
      { prayerIds: ["pr-1", "pr-2"], nextStatus: PrayerStatus.APPROVED },
      {},
      { repo: bulkRepo },
    );
    expect(validRes).toMatchObject({ ok: true, count: 2 });
    expect(bulkUpdateInTx).toHaveBeenCalledTimes(1);
    expect(getPrayerAuthorName("Budi Santoso", true)).toBe("Hamba Allah");
  });
});
