import { DonationStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { handleReconcileRequest } from "@/features/payments/services/reconcile";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("POST /api/payments/reconcile integration", () => {
  it("enforces rate limit and returns reconciled status from server", async () => {
    const store = new MemoryRateLimitStore();
    const reconcile = vi.fn(async (orderId: string) => ({
      ok: true as const,
      orderId,
      status: DonationStatus.PAID,
      paymentType: "qris",
      paidAt: new Date("2026-12-12T11:00:00Z"),
    }));

    for (let i = 0; i < 6; i += 1) {
      const req = new Request("http://localhost:3000/api/payments/reconcile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "203.0.113.1",
        },
        body: JSON.stringify({ orderId: "DON-20261212-TESTORDER1" }),
      });

      const res = await handleReconcileRequest(req, {
        rateLimitStore: store,
        reconcile,
      });
      expect(res.status).toBe(200);
      const data = (await res.json()) as { status: string };
      expect(data.status).toBe("PAID");
    }

    const limitedReq = new Request("http://localhost:3000/api/payments/reconcile", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "203.0.113.1",
      },
      body: JSON.stringify({ orderId: "DON-20261212-TESTORDER1" }),
    });

    const limitedRes = await handleReconcileRequest(limitedReq, {
      rateLimitStore: store,
      reconcile,
    });
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.headers.get("Retry-After")).toBeTruthy();
  });

  it("rejects invalid request payload", async () => {
    const req = new Request("http://localhost:3000/api/payments/reconcile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: "" }),
    });

    const res = await handleReconcileRequest(req, {
      rateLimitStore: new MemoryRateLimitStore(),
    });
    expect(res.status).toBe(400);
  });

  it("rejects cross-origin requests with 403", async () => {
    const req = new Request("http://localhost:3000/api/payments/reconcile", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example",
      },
      body: JSON.stringify({ orderId: "ZKT-20261212-TESTZKT001" }),
    });

    const res = await handleReconcileRequest(req, {
      rateLimitStore: new MemoryRateLimitStore(),
    });
    expect(res.status).toBe(403);
  });
});
