import type { ZakatType } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import {
  createZakatTransaction,
  type CreateZakatRepository,
} from "@/features/zakat/services/create-zakat-transaction";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

const ACTIVE_CONFIG: ActiveZakatConfig = {
  id: "cfg_1",
  isActive: true,
  effectiveFrom: "2026-12-01T00:00:00.000Z",
  goldPricePerGram: "1500000.00",
  silverPricePerGram: "15000.00",
  nisabGoldGrams: "85.0000",
  nisabSilverGrams: "595.0000",
  nisabIncomeMonthly: "7140000.00",
  nisabMaal: "85680000.00",
  nisabAgricultureKg: "653.000",
  agricultureCommodityPricePerKg: "7000.00",
  rateIncome: "0.02500",
  rateMaal: "0.02500",
  rateAgricultureRain: "0.10000",
  rateAgricultureIrrigated: "0.05000",
  fitrahAmountPerPerson: "45000.00",
  fitrahRiceKgPerPerson: "2.500",
  fidyahAmountPerDay: "45000.00",
  kafaratMealUnitAmount: "30000.00",
  hijriYear: 1447,
  sourceNote: "SK Uji Zakat",
  createdById: "admin_1",
  createdAt: "2026-12-01T00:00:00.000Z",
};

function createInMemoryRepo(config: ActiveZakatConfig | null = ACTIVE_CONFIG) {
  const rows: Array<{
    id: string;
    orderId: string;
    idempotencyKey?: string;
    userId: string | null;
    zakatType: ZakatType;
    amount: string;
    calculationSnapshot: unknown;
  }> = [];

  const repo: CreateZakatRepository = {
    async getActiveConfig() {
      return config;
    },
    async findByIdempotencyKey(key) {
      const hit = rows.find((r) => r.idempotencyKey === key);
      if (!hit) return null;
      return {
        id: hit.id,
        orderId: hit.orderId,
        userId: hit.userId,
        zakatType: hit.zakatType,
        amount: { toString: () => hit.amount },
        calculationSnapshot: hit.calculationSnapshot,
      };
    },
    async createPendingZakat(input) {
      const created = {
        id: `zkt_row_${rows.length + 1}`,
        orderId: input.orderId,
        idempotencyKey: input.idempotencyKey,
        userId: input.userId,
        zakatType: input.zakatType,
        amount: String(input.amount),
        calculationSnapshot: input.calculationSnapshot,
      };
      rows.push(created);
      return {
        id: created.id,
        orderId: created.orderId,
        amount: { toString: () => created.amount },
      };
    },
  };

  return { repo, rows };
}

describe("createZakatTransaction integration", () => {
  it("recalculates zakat on server, stores config snapshot, and supports guest + logged-in user + idempotency", async () => {
    const { repo, rows } = createInMemoryRepo();
    const store = new MemoryRateLimitStore();

    const guestRes = await createZakatTransaction(
      {
        calculation: {
          zakatType: "INCOME",
          period: "MONTHLY",
          monthlyIncome: 10_000_000,
          otherMonthlyIncome: 0,
          monthlyDebt: 0,
        },
        muzakkiName: "Ahmad Muzakki",
        muzakkiEmail: "ahmad@example.com",
        isAnonymous: false,
      },
      { clientIp: "10.0.0.1", sessionUserId: null, idempotencyKey: "zkt-idem-1" },
      { repo, rateLimitStore: store, generateOrderId: () => "ZKT-20261212-TEST000001" },
    );

    expect(guestRes.ok).toBe(true);
    if (guestRes.ok) {
      expect(guestRes.orderId).toBe("ZKT-20261212-TEST000001");
      expect(guestRes.calculatedAmount).toBe(250_000);
      expect(guestRes.amount).toBe("250000");
      expect(guestRes.deduplicated).toBe(false);
    }
    expect(rows[0]?.userId).toBeNull();
    expect(rows[0]?.calculationSnapshot).toMatchObject({
      zakatType: "INCOME",
      calculatedAmount: 250_000,
      finalAmount: 250_000,
      config: { id: "cfg_1", sourceNote: "SK Uji Zakat" },
    });

    const dupRes = await createZakatTransaction(
      {
        calculation: {
          zakatType: "INCOME",
          period: "MONTHLY",
          monthlyIncome: 10_000_000,
          otherMonthlyIncome: 0,
          monthlyDebt: 0,
        },
        muzakkiName: "Ahmad Muzakki",
        muzakkiEmail: "ahmad@example.com",
        isAnonymous: false,
      },
      { clientIp: "10.0.0.1", sessionUserId: null, idempotencyKey: "zkt-idem-1" },
      { repo, rateLimitStore: store },
    );
    expect(dupRes.ok).toBe(true);
    if (dupRes.ok) expect(dupRes.deduplicated).toBe(true);
    expect(rows).toHaveLength(1);

    const mismatchRes = await createZakatTransaction(
      {
        calculation: {
          zakatType: "FITRAH",
          personCount: 2,
          paymentMode: "MONEY",
        },
        muzakkiName: "Ahmad Muzakki",
        muzakkiEmail: "ahmad@example.com",
        isAnonymous: false,
      },
      { clientIp: "10.0.0.1", sessionUserId: null, idempotencyKey: "zkt-idem-1" },
      { repo, rateLimitStore: store },
    );
    expect(mismatchRes).toMatchObject({ ok: false, statusCode: 409 });

    const userRes = await createZakatTransaction(
      {
        calculation: {
          zakatType: "FITRAH",
          personCount: 2,
          paymentMode: "MONEY",
        },
        customAmount: 100_000,
        muzakkiName: "Siti",
        muzakkiPhone: "081234567890",
        isAnonymous: true,
      },
      { clientIp: "10.0.0.2", sessionUserId: "user_99" },
      { repo, rateLimitStore: store, generateOrderId: () => "ZKT-20261212-TEST000002" },
    );
    expect(userRes.ok).toBe(true);
    if (userRes.ok) {
      expect(userRes.calculatedAmount).toBe(90_000);
      expect(userRes.amount).toBe("100000");
    }
    expect(rows[1]?.userId).toBe("user_99");
  });

  it("rejects customAmount smaller than server-calculated zakat and enforces rate limit", async () => {
    const { repo } = createInMemoryRepo();
    const store = new MemoryRateLimitStore();

    const smaller = await createZakatTransaction(
      {
        calculation: {
          zakatType: "FITRAH",
          personCount: 2,
          paymentMode: "MONEY",
        },
        customAmount: 50_000,
        muzakkiName: "Budi",
        muzakkiEmail: "budi@example.com",
        isAnonymous: false,
      },
      { clientIp: "10.0.0.3" },
      { repo, rateLimitStore: store },
    );
    expect(smaller.ok).toBe(false);
    if (!smaller.ok) expect(smaller.statusCode).toBe(400);

    for (let i = 0; i < 9; i += 1) {
      await createZakatTransaction(
        {
          calculation: { zakatType: "FITRAH", personCount: 1, paymentMode: "MONEY" },
          muzakkiName: "Budi",
          muzakkiEmail: "budi@example.com",
          isAnonymous: false,
        },
        { clientIp: "10.0.0.3" },
        { repo, rateLimitStore: store },
      );
    }

    const limited = await createZakatTransaction(
      {
        calculation: { zakatType: "FITRAH", personCount: 1, paymentMode: "MONEY" },
        muzakkiName: "Budi",
        muzakkiEmail: "budi@example.com",
        isAnonymous: false,
      },
      { clientIp: "10.0.0.3" },
      { repo, rateLimitStore: store },
    );
    expect(limited.ok).toBe(false);
    if (!limited.ok) expect(limited.statusCode).toBe(429);
  });

  it("rejects when active zakat config is missing", async () => {
    const { repo } = createInMemoryRepo(null);
    const res = await createZakatTransaction(
      {
        calculation: { zakatType: "FITRAH", personCount: 1, paymentMode: "MONEY" },
        muzakkiName: "Budi",
        muzakkiEmail: "budi@example.com",
        isAnonymous: false,
      },
      { clientIp: "10.0.0.4" },
      { repo, rateLimitStore: new MemoryRateLimitStore() },
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.statusCode).toBe(422);
  });

  it("rejects with 409 when expectedConfigId does not match active config", async () => {
    const { repo } = createInMemoryRepo();
    const res = await createZakatTransaction(
      {
        calculation: { zakatType: "FITRAH", personCount: 1, paymentMode: "MONEY" },
        expectedConfigId: "cfg_outdated",
        muzakkiName: "Budi",
        muzakkiEmail: "budi@example.com",
        isAnonymous: false,
      },
      { clientIp: "10.0.0.5" },
      { repo, rateLimitStore: new MemoryRateLimitStore() },
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.statusCode).toBe(409);
  });

  it("rejects with 409 when expectedCalculatedAmount differs and snapshots live gold price", async () => {
    const liveConfig: ActiveZakatConfig = {
      ...ACTIVE_CONFIG,
      goldPricePerGram: "2458000.00",
      nisabMaal: "208930000.00",
      nisabIncomeMonthly: "17410833.00",
      goldPriceSource: "LIVE_API",
      liveGoldPrice: {
        pricePerGram: 2458000,
        buybackPrice: 2187000,
        materialType: "Emas Antam",
        recordedDate: "2026-12-20",
        fetchedAt: "2026-12-20T03:00:18.778Z",
        sourceName: "Harga Emas.com",
      },
    };
    const { repo, rows } = createInMemoryRepo(liveConfig);

    const stale = await createZakatTransaction(
      {
        calculation: {
          zakatType: "GOLD_SILVER",
          metalType: "GOLD",
          grossGrams: 100,
          wornJewelryGrams: 0,
          haulMet: true,
        },
        expectedCalculatedAmount: 3_750_000,
        muzakkiName: "Budi",
        muzakkiEmail: "budi@example.com",
        isAnonymous: false,
      },
      { clientIp: "10.0.0.6" },
      { repo, rateLimitStore: new MemoryRateLimitStore() },
    );
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.statusCode).toBe(409);

    const fresh = await createZakatTransaction(
      {
        calculation: {
          zakatType: "GOLD_SILVER",
          metalType: "GOLD",
          grossGrams: 100,
          wornJewelryGrams: 0,
          haulMet: true,
        },
        expectedCalculatedAmount: 6_145_000,
        muzakkiName: "Budi",
        muzakkiEmail: "budi@example.com",
        isAnonymous: false,
      },
      { clientIp: "10.0.0.7" },
      { repo, rateLimitStore: new MemoryRateLimitStore() },
    );
    expect(fresh.ok).toBe(true);
    expect(rows[0]?.calculationSnapshot).toMatchObject({
      config: {
        goldPriceSource: "LIVE_API",
        liveGoldPrice: {
          pricePerGram: 2458000,
          buybackPrice: 2187000,
          materialType: "Emas Antam",
          recordedDate: "2026-12-20",
          sourceName: "Harga Emas.com",
        },
      },
    });
  });
});
