import { describe, expect, it } from "vitest";
import {
  computeMidtransSignature,
  verifyMidtransSignature,
} from "@/features/payments/services/verify-signature";

describe("Midtrans signature verification", () => {
  it("verifies valid SHA512 signature and rejects tampered payloads", () => {
    const serverKey = "SB-Mid-server-secret";
    const signatureKey = computeMidtransSignature({
      orderId: "DON-20261212-ABC1234567",
      statusCode: "200",
      grossAmount: "50000.00",
      serverKey,
    });

    expect(
      verifyMidtransSignature({
        orderId: "DON-20261212-ABC1234567",
        statusCode: "200",
        grossAmount: "50000.00",
        signatureKey,
        serverKey,
      }),
    ).toBe(true);

    expect(
      verifyMidtransSignature({
        orderId: "DON-20261212-ABC1234567",
        statusCode: "200",
        grossAmount: "50000.00",
        signatureKey: `${signatureKey.slice(0, -1)}0`,
        serverKey,
      }),
    ).toBe(false);

    expect(
      verifyMidtransSignature({
        orderId: "DON-20261212-ABC1234567",
        statusCode: "200",
        grossAmount: "10000.00",
        signatureKey,
        serverKey,
      }),
    ).toBe(false);

    expect(
      verifyMidtransSignature({
        orderId: "DON-20261212-ABC1234567",
        statusCode: "200",
        grossAmount: "50000.00",
        signatureKey,
        serverKey: "",
      }),
    ).toBe(false);
  });
});
