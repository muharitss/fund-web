import { describe, expect, it } from "vitest";
import {
  generateDonationOrderId,
  isValidDonationOrderId,
} from "@/lib/utils/order-id";

describe("order-id generator", () => {
  it("generates orderId with DON-yyyyMMdd-<10 base32 chars> format", () => {
    const date = new Date("2026-12-12T10:00:00Z");
    const orderId = generateDonationOrderId(date);

    expect(orderId.startsWith("DON-20261212-")).toBe(true);
    expect(isValidDonationOrderId(orderId)).toBe(true);
    expect(orderId).toHaveLength("DON-20261212-".length + 10);
  });

  it("produces unique orderIds across consecutive calls", () => {
    const ids = new Set(Array.from({ length: 50 }, () => generateDonationOrderId()));
    expect(ids.size).toBe(50);
  });
});
