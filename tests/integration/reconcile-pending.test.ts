import { DonationStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { reconcilePendingTransactions } from "@/features/payments/jobs/reconcile-pending";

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
});
