import { afterEach, describe, expect, it, vi } from "vitest";
import { PaymentGatewayError } from "@/lib/midtrans/gateway";
import { MidtransGateway } from "@/lib/midtrans/midtrans-gateway";

describe("MidtransGateway timeout and 404 handling", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("treats HTTP 200 with Midtrans status_code 404 as 404 PaymentGatewayError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            status_code: "404",
            status_message: "Transaction doesn't exist.",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const gateway = new MidtransGateway("SB-Mid-server-test", false);
    await expect(gateway.getTransactionStatus("DON-20261212-MISSING123")).rejects.toMatchObject({
      name: "PaymentGatewayError",
      statusCode: 404,
    });
  });

  it("wraps fetch timeouts/network aborts into 502 PaymentGatewayError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        expect(init?.signal).toBeInstanceOf(AbortSignal);
        const err = new Error("The operation timed out");
        err.name = "TimeoutError";
        throw err;
      }),
    );

    const gateway = new MidtransGateway("SB-Mid-server-test", false, 250);
    await expect(
      gateway.createSnapTransaction({
        orderId: "DON-20261212-TIMEOUT123",
        grossAmount: 50_000,
        itemName: "Program Tes",
        customer: { firstName: "Donatur" },
      }),
    ).rejects.toBeInstanceOf(PaymentGatewayError);

    await expect(
      gateway.getTransactionStatus("DON-20261212-TIMEOUT123"),
    ).rejects.toMatchObject({ statusCode: 502 });
  });
});
