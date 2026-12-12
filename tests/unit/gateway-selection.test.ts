import { describe, expect, it } from "vitest";
import {
  getPaymentGateway,
  MidtransConfigError,
  MidtransGateway,
  MockPaymentGateway,
} from "@/lib/midtrans";

describe("payment gateway selection", () => {
  it("returns MockPaymentGateway in non-production when MIDTRANS_SERVER_KEY is empty", () => {
    const gw = getPaymentGateway({ NODE_ENV: "development" });
    expect(gw).toBeInstanceOf(MockPaymentGateway);
    expect(gw.mode).toBe("mock");
  });

  it("throws MidtransConfigError in production when MIDTRANS_SERVER_KEY is missing", () => {
    expect(() => getPaymentGateway({ NODE_ENV: "production" })).toThrow(
      MidtransConfigError,
    );
  });

  it("returns MidtransGateway when MIDTRANS_SERVER_KEY is configured", () => {
    const gw = getPaymentGateway({
      NODE_ENV: "production",
      MIDTRANS_SERVER_KEY: "SB-Mid-server-test",
      MIDTRANS_IS_PRODUCTION: "false",
    });
    expect(gw).toBeInstanceOf(MidtransGateway);
    expect(gw.mode).toBe("midtrans");
  });
});
