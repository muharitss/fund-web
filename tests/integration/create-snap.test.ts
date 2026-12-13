import { DonationStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createSnapForDonation,
  type CreateSnapRepository,
  type DonationForSnap,
} from "@/features/payments/services/create-snap";
import type { PaymentGateway } from "@/lib/midtrans";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("createSnapForDonation integration", () => {
  it("creates Snap token using DB amount and reuses valid token on subsequent calls", async () => {
    let record: DonationForSnap = {
      id: "don_1",
      orderId: "DON-20261212-ABC1234567",
      amount: { toString: () => "75000.00" },
      status: DonationStatus.PENDING,
      donorName: "Rina",
      donorEmail: "rina@example.com",
      donorPhone: null,
      program: { title: "Program Wakaf Sumur" },
      payment: null,
    };

    const repo: CreateSnapRepository = {
      async findDonation() {
        return record;
      },
      async savePaymentSnap(input) {
        record = {
          ...record,
          payment: {
            id: "pay_1",
            snapToken: input.snapToken,
            expiresAt: input.expiresAt,
          },
        };
      },
    };

    const createSnapMock = vi.fn(async (params: { grossAmount: number }) => ({
      token: "snap-token-abc",
      redirectUrl: "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-abc",
      expiresAt: new Date("2026-12-13T10:00:00Z"),
      receivedGrossAmount: params.grossAmount,
    }));

    const gateway: PaymentGateway = {
      mode: "midtrans",
      createSnapTransaction: createSnapMock,
      getTransactionStatus: vi.fn(),
      verifySignature: vi.fn(),
    };

    const now = () => new Date("2026-12-12T10:00:00Z");

    const first = await createSnapForDonation(
      { donationId: "don_1" },
      { repo, gateway, now },
    );
    expect(first).toEqual({ ok: true, snapToken: "snap-token-abc" });
    expect(createSnapMock).toHaveBeenCalledTimes(1);
    expect(createSnapMock).toHaveBeenCalledWith(
      expect.objectContaining({ grossAmount: 75000 }),
    );

    const second = await createSnapForDonation(
      { donationId: "don_1" },
      { repo, gateway, now },
    );
    expect(second).toEqual({ ok: true, snapToken: "snap-token-abc" });
    expect(createSnapMock).toHaveBeenCalledTimes(1);
  });

  it("rejects non-PENDING donations", async () => {
    const repo: CreateSnapRepository = {
      async findDonation() {
        return {
          id: "don_paid",
          orderId: "DON-20261212-PAID123456",
          amount: { toString: () => "50000.00" },
          status: DonationStatus.PAID,
          donorName: "Rina",
          donorEmail: "rina@example.com",
          donorPhone: null,
          program: { title: "Program" },
          payment: null,
        };
      },
      async savePaymentSnap() {},
    };

    const res = await createSnapForDonation({ orderId: "DON-20261212-PAID123456" }, { repo });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.statusCode).toBe(409);
  });

  it("returns 409 when existing Snap token is expired without calling Midtrans again", async () => {
    const createSnapMock = vi.fn();
    const repo: CreateSnapRepository = {
      async findDonation() {
        return {
          id: "don_exp",
          orderId: "DON-20261212-EXP1234567",
          amount: { toString: () => "50000.00" },
          status: DonationStatus.PENDING,
          donorName: "Rina",
          donorEmail: "rina@example.com",
          donorPhone: null,
          program: { title: "Program" },
          payment: {
            id: "pay_exp",
            snapToken: "old-expired-token",
            expiresAt: new Date("2026-12-11T10:00:00Z"),
          },
        };
      },
      async savePaymentSnap() {},
    };

    const gateway: PaymentGateway = {
      mode: "midtrans",
      createSnapTransaction: createSnapMock,
      getTransactionStatus: vi.fn(),
      verifySignature: vi.fn(),
    };

    const res = await createSnapForDonation(
      { donationId: "don_exp" },
      { repo, gateway, now: () => new Date("2026-12-12T10:00:00Z") },
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.statusCode).toBe(409);
    expect(createSnapMock).not.toHaveBeenCalled();
  });
});
