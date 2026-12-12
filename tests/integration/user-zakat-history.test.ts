import { DonationStatus, ZakatType } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  getUserZakat,
  type GetUserZakatRepository,
} from "@/features/zakat/services/get-user-zakat";
import {
  listUserZakat,
  type ListUserZakatRepository,
} from "@/features/zakat/services/list-user-zakat";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

const SAMPLE_RECORDS = [
  {
    id: "zkt_1",
    userId: "user_a",
    orderId: "ZKT-20261212-USERA00001",
    zakatType: ZakatType.INCOME,
    amount: "250000.00",
    status: DonationStatus.PAID,
    muzakkiName: "User A",
    isAnonymous: false,
    calculationSnapshot: {
      calculatedAmount: 250000,
      finalAmount: 250000,
      config: { sourceNote: "SK BAZNAS 2026" },
      result: { explanation: "Penghasilan mencapai nisab." },
    },
    createdAt: new Date("2026-12-10T10:00:00Z"),
    paidAt: new Date("2026-12-10T10:05:00Z"),
    payment: { paymentType: "qris" },
  },
  {
    id: "zkt_2",
    userId: "user_b",
    orderId: "ZKT-20261212-USERB00001",
    zakatType: ZakatType.FITRAH,
    amount: "90000.00",
    status: DonationStatus.PENDING,
    muzakkiName: "User B",
    isAnonymous: false,
    calculationSnapshot: {},
    createdAt: new Date("2026-12-11T10:00:00Z"),
    paidAt: null,
    payment: null,
  },
];

describe("user zakat history services & IDOR guard", () => {
  it("lists only zakat transactions owned by the session user with separate paidTotal", async () => {
    const repo: ListUserZakatRepository = {
      async countAndFind({ userId, statuses }) {
        const owned = SAMPLE_RECORDS.filter(
          (r) =>
            r.userId === userId &&
            (!statuses || statuses.includes(r.status)),
        );
        const paidTotal = SAMPLE_RECORDS.filter(
          (r) => r.userId === userId && r.status === DonationStatus.PAID,
        ).reduce((sum, r) => sum + Number(r.amount), 0);

        return {
          total: owned.length,
          paidTotal: String(paidTotal),
          items: owned.map((r) => ({
            id: r.id,
            orderId: r.orderId,
            zakatType: r.zakatType,
            amount: { toString: () => r.amount },
            status: r.status,
            createdAt: r.createdAt,
            paidAt: r.paidAt,
          })),
        };
      },
    };

    const result = await listUserZakat("user_a", { status: "semua" }, repo);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.id).toBe("zkt_1");
    expect(result.paidTotal).toBe("250000");
  });

  it("prevents IDOR by returning null for zakat records owned by another user", async () => {
    const repo: GetUserZakatRepository = {
      async findByIdForUser(id, userId) {
        const hit = SAMPLE_RECORDS.find(
          (r) => r.id === id && r.userId === userId,
        );
        if (!hit) return null;
        return {
          ...hit,
          amount: { toString: () => hit.amount },
        };
      },
    };

    const own = await getUserZakat("user_a", "zkt_1", repo);
    expect(own).not.toBeNull();
    expect(own?.summary.calculatedAmount).toBe(250000);
    expect(own?.summary.sourceNote).toBe("SK BAZNAS 2026");

    const crossUser = await getUserZakat("user_a", "zkt_2", repo);
    expect(crossUser).toBeNull();
  });
});
