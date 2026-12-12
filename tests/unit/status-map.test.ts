import { DonationStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  amountsMatch,
  isValidStatusTransition,
  mapMidtransStatus,
} from "@/features/payments/services/status-map";

describe("Midtrans status mapping and transitions", () => {
  it("maps Midtrans statuses accurately", () => {
    expect(mapMidtransStatus("settlement")).toBe(DonationStatus.PAID);
    expect(mapMidtransStatus("capture", "accept")).toBe(DonationStatus.PAID);
    expect(mapMidtransStatus("capture", "challenge")).toBe(
      DonationStatus.PENDING,
    );
    expect(mapMidtransStatus("capture", "deny")).toBe(DonationStatus.FAILED);
    expect(mapMidtransStatus("pending")).toBe(DonationStatus.PENDING);
    expect(mapMidtransStatus("deny")).toBe(DonationStatus.FAILED);
    expect(mapMidtransStatus("failure")).toBe(DonationStatus.FAILED);
    expect(mapMidtransStatus("expire")).toBe(DonationStatus.EXPIRED);
    expect(mapMidtransStatus("cancel")).toBe(DonationStatus.CANCELLED);
    expect(mapMidtransStatus("refund")).toBe(DonationStatus.REFUNDED);
    expect(mapMidtransStatus("partial_refund")).toBe(DonationStatus.REFUNDED);
    expect(mapMidtransStatus("chargeback")).toBe(DonationStatus.REFUNDED);
    expect(mapMidtransStatus("unknown")).toBeNull();
  });

  it("enforces valid status transitions only", () => {
    expect(
      isValidStatusTransition(DonationStatus.PENDING, DonationStatus.PAID),
    ).toBe(true);
    expect(
      isValidStatusTransition(DonationStatus.PENDING, DonationStatus.EXPIRED),
    ).toBe(true);
    expect(
      isValidStatusTransition(DonationStatus.PAID, DonationStatus.REFUNDED),
    ).toBe(true);

    expect(
      isValidStatusTransition(DonationStatus.PAID, DonationStatus.PENDING),
    ).toBe(false);
    expect(
      isValidStatusTransition(DonationStatus.PAID, DonationStatus.FAILED),
    ).toBe(false);
    expect(
      isValidStatusTransition(DonationStatus.EXPIRED, DonationStatus.PAID),
    ).toBe(false);
  });

  it("compares amounts strictly to the cent", () => {
    expect(amountsMatch("50000.00", "50000")).toBe(true);
    expect(amountsMatch("50000", "50000.00")).toBe(true);
    expect(amountsMatch("50000.00", "50000.01")).toBe(false);
    expect(amountsMatch("50000.00", "10000.00")).toBe(false);
  });
});
