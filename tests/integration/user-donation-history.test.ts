import { DonationStatus, PrayerStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  getUserDonation,
  type GetUserDonationRepository,
} from "@/features/donations/services/get-user-donation";
import {
  listUserDonations,
  type ListUserDonationsRepository,
} from "@/features/donations/services/list-user-donations";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("user donation history & IDOR protection integration", () => {
  const dataset = Array.from({ length: 12 }, (_, idx) => ({
    id: `don_${idx + 1}`,
    orderId: `DON-20261212-TEST${String(idx + 1).padStart(6, "0")}`,
    userId: idx < 11 ? "user_a" : "user_b",
    amount: { toString: () => `${(idx + 1) * 10000}.00` },
    status:
      idx % 3 === 0
        ? DonationStatus.PAID
        : idx % 3 === 1
          ? DonationStatus.PENDING
          : DonationStatus.EXPIRED,
    donorName: idx < 11 ? "User A" : "User B",
    onBehalfOf: null,
    isAnonymous: false,
    message: "Semoga berkah",
    createdAt: new Date(`2026-12-${String((idx % 9) + 1).padStart(2, "0")}T10:00:00Z`),
    paidAt: idx % 3 === 0 ? new Date("2026-12-12T10:00:00Z") : null,
    program: { id: "prog_1", slug: "program-1", title: "Program 1" },
    payment: { paymentType: "qris" },
    prayer: { status: PrayerStatus.PENDING },
  }));

  it("lists only current user's donations with status filter and pagination", async () => {
    const listRepo: ListUserDonationsRepository = {
      async countAndFind({ userId, statuses, skip, take }) {
        const filtered = dataset.filter(
          (row) =>
            row.userId === userId &&
            (!statuses || statuses.includes(row.status)),
        );
        return {
          total: filtered.length,
          items: filtered.slice(skip, skip + take),
        };
      },
    };

    const page1 = await listUserDonations("user_a", { halaman: "1" }, listRepo);
    expect(page1.total).toBe(11);
    expect(page1.totalPages).toBe(2);
    expect(page1.items).toHaveLength(10);

    const page2 = await listUserDonations("user_a", { halaman: "2" }, listRepo);
    expect(page2.items).toHaveLength(1);

    const paidOnly = await listUserDonations(
      "user_a",
      { status: "berhasil" },
      listRepo,
    );
    expect(paidOnly.items.every((item) => item.status === DonationStatus.PAID)).toBe(
      true,
    );
  });

  it("prevents IDOR: returns null (404) when user accesses another user's donation", async () => {
    const detailRepo: GetUserDonationRepository = {
      async findByIdForUser(userId, donationId) {
        return (
          dataset.find(
            (row) => row.id === donationId && row.userId === userId,
          ) ?? null
        );
      },
    };

    const own = await getUserDonation("user_a", "don_1", detailRepo);
    expect(own?.id).toBe("don_1");
    expect(own?.prayerStatus).toBe(PrayerStatus.PENDING);

    const crossUser = await getUserDonation("user_a", "don_12", detailRepo);
    expect(crossUser).toBeNull();
  });
});
