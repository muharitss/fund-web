import { DonationStatus, ZakatType } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";
import {
  getRecentActivity,
  type RecentActivityRepository,
} from "@/features/account/services/get-recent-activity";
import {
  listUserDonations,
  type ListUserDonationsRepository,
} from "@/features/donations/services/list-user-donations";
import {
  listUserZakat,
  type ListUserZakatRepository,
} from "@/features/zakat/services/list-user-zakat";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("recent activity & history search integration", () => {
  it("merges donations and zakat newest-first up to limit and isolates userId", async () => {
    const donations = [
      {
        id: "don_1",
        userId: "user_a",
        orderId: "DON-20261201-AAA",
        amount: { toString: () => "50000" },
        status: DonationStatus.PAID,
        createdAt: new Date("2026-12-01T10:00:00Z"),
        paidAt: new Date("2026-12-01T10:02:00Z"),
        program: { title: "Sedekah Pangan" },
      },
      {
        id: "don_2",
        userId: "user_a",
        orderId: "DON-20261205-BBB",
        amount: { toString: () => "100000" },
        status: DonationStatus.PENDING,
        createdAt: new Date("2026-12-05T10:00:00Z"),
        paidAt: null,
        program: { title: "Wakaf Sumur" },
      },
      {
        id: "don_other",
        userId: "user_b",
        orderId: "DON-20261212-OTHER",
        amount: { toString: () => "900000" },
        status: DonationStatus.PAID,
        createdAt: new Date("2026-12-12T10:00:00Z"),
        paidAt: new Date("2026-12-12T10:01:00Z"),
        program: { title: "Milik User Lain" },
      },
    ];

    const zakats = [
      {
        id: "zkt_1",
        userId: "user_a",
        orderId: "ZKT-20261206-CCC",
        zakatType: ZakatType.INCOME,
        amount: { toString: () => "250000" },
        status: DonationStatus.PAID,
        createdAt: new Date("2026-12-06T10:00:00Z"),
        paidAt: new Date("2026-12-06T10:05:00Z"),
      },
      {
        id: "zkt_2",
        userId: "user_a",
        orderId: "ZKT-20261203-DDD",
        zakatType: ZakatType.FITRAH,
        amount: { toString: () => "90000" },
        status: DonationStatus.EXPIRED,
        createdAt: new Date("2026-12-03T10:00:00Z"),
        paidAt: null,
      },
    ];

    const repo: RecentActivityRepository = {
      async findRecentDonations(userId, take) {
        return donations
          .filter((d) => d.userId === userId)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(0, take);
      },
      async findRecentZakat(userId, take) {
        return zakats
          .filter((z) => z.userId === userId)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(0, take);
      },
    };

    const recent = await getRecentActivity("user_a", 3, repo);
    expect(recent).toHaveLength(3);
    expect(recent.map((r) => `${r.kind}:${r.id}`)).toEqual([
      "ZAKAT:zkt_1",
      "DONATION:don_2",
      "ZAKAT:zkt_2",
    ]);
    expect(recent[0]?.title).toBe(ZAKAT_TYPE_LABELS.INCOME);
    expect(recent[0]?.href).toBe("/akun/riwayat/zakat/zkt_1");
    expect(recent[1]?.href).toBe("/akun/riwayat/don_2");
  });

  it("filters user donations and zakat by search query (>= 2 chars) without exposing other users", async () => {
    const donationData = [
      {
        id: "d1",
        userId: "user_a",
        orderId: "DON-20261210-ALPHA",
        amount: { toString: () => "50000" },
        status: DonationStatus.PAID,
        createdAt: new Date("2026-12-10T10:00:00Z"),
        paidAt: new Date("2026-12-10T10:01:00Z"),
        program: { id: "p1", slug: "sumur-bersih", title: "Wakaf Sumur Bersih" },
      },
      {
        id: "d2",
        userId: "user_b",
        orderId: "DON-20261210-ALPHA2",
        amount: { toString: () => "75000" },
        status: DonationStatus.PAID,
        createdAt: new Date("2026-12-10T10:00:00Z"),
        paidAt: new Date("2026-12-10T10:01:00Z"),
        program: { id: "p1", slug: "sumur-bersih", title: "Wakaf Sumur Bersih" },
      },
    ];

    const donationRepo: ListUserDonationsRepository = {
      async countAndFind({ userId, search, skip, take }) {
        const needle = search?.toLowerCase();
        const filtered = donationData.filter(
          (row) =>
            row.userId === userId &&
            (!needle ||
              row.orderId.toLowerCase().includes(needle) ||
              row.program.title.toLowerCase().includes(needle)),
        );
        return {
          total: filtered.length,
          items: filtered.slice(skip, skip + take),
        };
      },
    };

    const byProgram = await listUserDonations(
      "user_a",
      { q: "sumur" },
      donationRepo,
    );
    expect(byProgram.items).toHaveLength(1);
    expect(byProgram.items[0]?.id).toBe("d1");
    expect(byProgram.search).toBe("sumur");

    const shortQuery = await listUserDonations(
      "user_a",
      { q: "s" },
      donationRepo,
    );
    expect(shortQuery.search).toBeUndefined();

    const zakatData = [
      {
        id: "z1",
        userId: "user_a",
        orderId: "ZKT-20261210-FITRAH",
        zakatType: ZakatType.FITRAH,
        amount: { toString: () => "90000" },
        status: DonationStatus.PAID,
        createdAt: new Date("2026-12-10T10:00:00Z"),
        paidAt: new Date("2026-12-10T10:01:00Z"),
      },
      {
        id: "z2",
        userId: "user_b",
        orderId: "ZKT-20261210-FITRAH2",
        zakatType: ZakatType.FITRAH,
        amount: { toString: () => "90000" },
        status: DonationStatus.PAID,
        createdAt: new Date("2026-12-10T10:00:00Z"),
        paidAt: new Date("2026-12-10T10:01:00Z"),
      },
    ];

    const zakatRepo: ListUserZakatRepository = {
      async countAndFind({ userId, search, skip, take }) {
        const needle = search?.toLowerCase();
        const filtered = zakatData.filter(
          (row) =>
            row.userId === userId &&
            (!needle ||
              row.orderId.toLowerCase().includes(needle) ||
              ZAKAT_TYPE_LABELS[row.zakatType].toLowerCase().includes(needle)),
        );
        return {
          total: filtered.length,
          paidTotal: "90000",
          items: filtered.slice(skip, skip + take),
        };
      },
    };

    const zakatHit = await listUserZakat("user_a", { q: "fitrah" }, zakatRepo);
    expect(zakatHit.items).toHaveLength(1);
    expect(zakatHit.items[0]?.id).toBe("z1");
  });
});
