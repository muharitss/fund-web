import { DonationStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { reconcilePendingTransactions } from "@/features/payments/jobs/reconcile-pending";
import type { PaymentEventRepository } from "@/features/payments/services/process-payment-event";
import { reconcileTransaction } from "@/features/payments/services/reconcile";
import { PaymentGatewayError, type PaymentGateway } from "@/lib/midtrans";

vi.mock("@/lib/db/prisma", () => ({
  prisma: {},
}));

describe("scheduled pending payment reconciliation", () => {
  it("reconciles stale pending orders and counts updated, unchanged, and error outcomes", async () => {
    const fixedNow = new Date("2026-12-14T01:00:00.000Z");
    let receivedCutoff: Date | undefined;

    const summary = await reconcilePendingTransactions(
      { olderThanMinutes: 15, limit: 20 },
      {
        now: () => fixedNow,
        pendingRepo: {
          findStalePendingOrderIds: async (cutoff) => {
            receivedCutoff = cutoff;
            return ["DON-1", "ZAK-2", "DON-3", "DON-4"];
          },
        },
        reconcileFn: async (orderId) => {
          if (orderId === "DON-1") {
            return {
              ok: true,
              orderId,
              status: DonationStatus.PAID,
              paymentType: "qris",
              paidAt: fixedNow,
            };
          }
          if (orderId === "ZAK-2") {
            return {
              ok: true,
              orderId,
              status: DonationStatus.PENDING,
              paymentType: null,
              paidAt: null,
            };
          }
          if (orderId === "DON-3") {
            return {
              ok: false,
              statusCode: 502,
              message: "Gateway timeout",
            };
          }
          throw new Error("Unexpected DB error");
        },
      },
    );

    expect(receivedCutoff?.toISOString()).toBe("2026-12-14T00:45:00.000Z");
    expect(summary).toEqual({
      checked: 4,
      updated: 1,
      unchanged: 1,
      errors: 2,
      orderIds: ["DON-1", "ZAK-2", "DON-3", "DON-4"],
    });
  });

  it("protects /api/cron/reconcile-pending with CRON_SECRET", async () => {
    const { handleCronReconcileRequest } = await import(
      "@/features/payments/jobs/reconcile-pending"
    );

    const noSecretRes = await handleCronReconcileRequest(
      new Request("https://example.org/api/cron/reconcile-pending"),
      { cronSecret: "" },
    );
    expect(noSecretRes.status).toBe(503);

    const missingAuthRes = await handleCronReconcileRequest(
      new Request("https://example.org/api/cron/reconcile-pending"),
      { cronSecret: "super-cron-secret" },
    );
    expect(missingAuthRes.status).toBe(401);

    const wrongAuthRes = await handleCronReconcileRequest(
      new Request("https://example.org/api/cron/reconcile-pending", {
        headers: { Authorization: "Bearer wrong-secret" },
      }),
      { cronSecret: "super-cron-secret" },
    );
    expect(wrongAuthRes.status).toBe(401);

    const okRes = await handleCronReconcileRequest(
      new Request("https://example.org/api/cron/reconcile-pending", {
        headers: { Authorization: "Bearer super-cron-secret" },
      }),
      {
        cronSecret: "super-cron-secret",
        runJob: async () => ({
          checked: 2,
          updated: 1,
          unchanged: 1,
          errors: 0,
          orderIds: ["DON-1", "ZAK-2"],
        }),
      },
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
    expect(await okRes.json()).toEqual({
      ok: true,
      summary: {
        checked: 2,
        updated: 1,
        unchanged: 1,
        errors: 0,
        orderIds: ["DON-1", "ZAK-2"],
      },
    });
  });

  it("expires stale abandoned 404 orders (>24h or past expiresAt) while keeping fresh 404 orders PENDING", async () => {
    const fixedNow = new Date("2026-12-14T12:00:00.000Z");
    const orders = new Map<
      string,
      {
        orderId: string;
        status: DonationStatus;
        amount: string;
        createdAt: Date;
        expiresAt: Date | null;
      }
    >([
      [
        "DON-STALE",
        {
          orderId: "DON-STALE",
          status: DonationStatus.PENDING,
          amount: "50000.00",
          createdAt: new Date("2026-12-13T10:00:00.000Z"),
          expiresAt: null,
        },
      ],
      [
        "DON-FRESH",
        {
          orderId: "DON-FRESH",
          status: DonationStatus.PENDING,
          amount: "50000.00",
          createdAt: new Date("2026-12-14T11:30:00.000Z"),
          expiresAt: new Date("2026-12-15T11:30:00.000Z"),
        },
      ],
    ]);

    const eventRepo: PaymentEventRepository = {
      findEventByDedupeKey: async () => null,
      recordWebhookEvent: async () => {},
      findOrder: async (orderId) => {
        const o = orders.get(orderId);
        if (!o) return null;
        return {
          entityType: "DONATION",
          entityId: orderId,
          orderId: o.orderId,
          programId: "prog_1",
          amount: { toString: () => o.amount },
          status: o.status,
          paidAt: null,
          payment: null,
        };
      },
      recordAnomalyAudit: async () => {},
      applyTransition: async (input) => {
        const o = orders.get(input.orderId);
        if (!o || o.status !== input.fromStatus) return { applied: false };
        o.status = input.toStatus;
        return { applied: true };
      },
    };

    const gateway: PaymentGateway = {
      mode: "midtrans",
      createSnapTransaction: vi.fn(),
      getTransactionStatus: vi.fn(async () => {
        throw new PaymentGatewayError("Not found", 404);
      }),
      verifySignature: vi.fn(),
    };

    const summary = await reconcilePendingTransactions(
      { olderThanMinutes: 15, limit: 20 },
      {
        now: () => fixedNow,
        gateway,
        eventRepo,
        pendingRepo: {
          findStalePendingOrderIds: async () => ["DON-STALE", "DON-FRESH"],
        },
        reconcileRepo: {
          findOrderSummary: async (orderId) => {
            const o = orders.get(orderId);
            return o
              ? {
                  orderId: o.orderId,
                  status: o.status,
                  paidAt: null,
                  paymentType: null,
                  amount: o.amount,
                  createdAt: o.createdAt,
                  expiresAt: o.expiresAt,
                }
              : null;
          },
        },
        reconcileFn: reconcileTransaction,
      },
    );

    expect(summary).toEqual({
      checked: 2,
      updated: 1,
      unchanged: 1,
      errors: 0,
      orderIds: ["DON-STALE", "DON-FRESH"],
    });
    expect(orders.get("DON-STALE")?.status).toBe(DonationStatus.EXPIRED);
    expect(orders.get("DON-FRESH")?.status).toBe(DonationStatus.PENDING);
  });
});
