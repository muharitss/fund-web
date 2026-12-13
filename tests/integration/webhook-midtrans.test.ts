import {
  DonationStatus,
  WebhookEventResult,
  type AuditActorType,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  processPaymentEvent,
  recordRejectedWebhookEvent,
  type PaymentEventRepository,
} from "@/features/payments/services/process-payment-event";
import { computeMidtransSignature } from "@/features/payments/services/verify-signature";
import { POST as webhookPost } from "@/app/api/webhooks/midtrans/route";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

function createInMemoryPaymentState(initialStatus: DonationStatus = DonationStatus.PENDING) {
  const program = {
    id: "prog_1",
    collectedAmount: 100_000,
    donorCount: 2,
  };
  const donation = {
    id: "don_1",
    orderId: "DON-20261212-TESTORDER1",
    programId: "prog_1",
    amount: "50000.00",
    status: initialStatus,
    paidAt: initialStatus === DonationStatus.PAID ? new Date("2026-12-12T08:00:00Z") : null,
  };

  const webhookEvents: Array<{
    orderId: string;
    dedupeKey: string | null;
    signatureValid: boolean;
    result: WebhookEventResult;
  }> = [];
  const ledgerEntries: Array<{ entryType: string; amount: string }> = [];
  const auditLogs: Array<{ action: string; actorType: AuditActorType }> = [];

  const repo: PaymentEventRepository = {
    async findEventByDedupeKey(dedupeKey) {
      const hit = webhookEvents.find((e) => e.dedupeKey === dedupeKey);
      return hit ? { id: dedupeKey } : null;
    },
    async recordWebhookEvent(input) {
      webhookEvents.push({
        orderId: input.orderId,
        dedupeKey: input.dedupeKey ?? null,
        signatureValid: input.signatureValid,
        result: input.result,
      });
    },
    async findOrder(orderId) {
      if (orderId !== donation.orderId) return null;
      return {
        entityType: "DONATION",
        entityId: donation.id,
        orderId: donation.orderId,
        programId: donation.programId,
        amount: { toString: () => donation.amount },
        status: donation.status,
        paidAt: donation.paidAt,
        payment: { id: "pay_1", currency: "IDR", status: donation.status },
      };
    },
    async recordAnomalyAudit(input) {
      auditLogs.push({
        action: "PAYMENT_AMOUNT_ANOMALY",
        actorType: input.actorType,
      });
    },
    async applyTransition(input) {
      if (donation.status !== input.fromStatus) {
        return { applied: false };
      }
      donation.status = input.toStatus;
      donation.paidAt = input.paidAt;

      if (
        input.fromStatus === DonationStatus.PENDING &&
        input.toStatus === DonationStatus.PAID
      ) {
        program.collectedAmount += Number(input.amount);
        program.donorCount += 1;
        ledgerEntries.push({ entryType: "DONATION_IN", amount: input.amount });
      } else if (
        input.fromStatus === DonationStatus.PAID &&
        input.toStatus === DonationStatus.REFUNDED
      ) {
        program.collectedAmount -= Number(input.amount);
        program.donorCount -= 1;
        ledgerEntries.push({ entryType: "REFUND_OUT", amount: `-${input.amount}` });
      }

      auditLogs.push({
        action: "PAYMENT_STATUS_CHANGED",
        actorType: input.actorType,
      });

      if (input.webhookEvent) {
        webhookEvents.push({
          orderId: input.orderId,
          dedupeKey: input.webhookEvent.dedupeKey,
          signatureValid: true,
          result: WebhookEventResult.PROCESSED,
        });
      }

      return { applied: true };
    },
  };

  return { repo, program, donation, webhookEvents, ledgerEntries, auditLogs };
}

describe("Midtrans webhook processing integration", () => {
  it("rejects invalid webhook signature with 401 via HTTP route", async () => {
    process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-test-key";
    const req = new Request("http://localhost:3000/api/webhooks/midtrans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order_id: "DON-20261212-TESTORDER1",
        status_code: "200",
        gross_amount: "50000.00",
        transaction_status: "settlement",
        signature_key: "invalid-signature",
      }),
    });

    const res = await webhookPost(req);
    expect(res.status).toBe(401);

    const state = createInMemoryPaymentState();
    await recordRejectedWebhookEvent(
      {
        orderId: "DON-20261212-TESTORDER1",
        transactionStatus: "settlement",
        rawPayload: {},
      },
      state.repo,
    );
    expect(state.webhookEvents[0]?.result).toBe(WebhookEventResult.REJECTED);
    expect(state.webhookEvents[0]?.signatureValid).toBe(false);
    expect(state.donation.status).toBe(DonationStatus.PENDING);
  });

  it("returns 200 TEST_NOTIFICATION for validly signed payment_notif_test_ payloads and 401 if invalid", async () => {
    const serverKey = "SB-Mid-server-test-key";
    process.env.MIDTRANS_SERVER_KEY = serverKey;

    const validSignature = computeMidtransSignature({
      orderId: "payment_notif_test_G634147701_123",
      statusCode: "200",
      grossAmount: "105000.00",
      serverKey,
    });

    const okReq = new Request("http://localhost:3000/api/webhooks/midtrans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order_id: "payment_notif_test_G634147701_123",
        merchant_id: "G634147701",
        status_code: "200",
        gross_amount: "105000.00",
        transaction_status: "settlement",
        signature_key: validSignature,
      }),
    });
    const okRes = await webhookPost(okReq);
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({
      status: "ok",
      outcome: "TEST_NOTIFICATION",
    });

    const badReq = new Request("http://localhost:3000/api/webhooks/midtrans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order_id: "payment_notif_test_G634147701_123",
        merchant_id: "G634147701",
        status_code: "200",
        gross_amount: "105000.00",
        transaction_status: "settlement",
        signature_key: "invalid-signature",
      }),
    });
    const badRes = await webhookPost(badReq);
    expect(badRes.status).toBe(401);
  });

  it("handles duplicate settlement webhooks without double-counting program or ledger", async () => {
    const state = createInMemoryPaymentState();
    const serverKey = "SB-Mid-server-test";
    const signature = computeMidtransSignature({
      orderId: state.donation.orderId,
      statusCode: "200",
      grossAmount: "50000.00",
      serverKey,
    });
    expect(signature).toHaveLength(128);

    const payload = {
      source: "WEBHOOK" as const,
      orderId: state.donation.orderId,
      transactionStatus: "settlement",
      statusCode: "200",
      grossAmount: "50000.00",
      currency: "IDR",
      paymentType: "qris",
      transactionId: "tx-1",
      rawPayload: { order_id: state.donation.orderId },
    };

    const first = await processPaymentEvent(payload, { repo: state.repo });
    expect(first.outcome).toBe("PROCESSED");
    expect(first.status).toBe(DonationStatus.PAID);
    expect(state.program.collectedAmount).toBe(150_000);
    expect(state.program.donorCount).toBe(3);
    expect(state.ledgerEntries).toEqual([
      { entryType: "DONATION_IN", amount: "50000.00" },
    ]);
    expect(state.auditLogs).toHaveLength(1);

    const second = await processPaymentEvent(payload, { repo: state.repo });
    expect(second.outcome).toBe("DUPLICATE");
    expect(state.program.collectedAmount).toBe(150_000);
    expect(state.program.donorCount).toBe(3);
    expect(state.ledgerEntries).toHaveLength(1);
  });

  it("flags amount mismatch as ANOMALY without changing donation status", async () => {
    const state = createInMemoryPaymentState();
    const res = await processPaymentEvent(
      {
        source: "WEBHOOK",
        orderId: state.donation.orderId,
        transactionStatus: "settlement",
        statusCode: "200",
        grossAmount: "1000.00",
        currency: "IDR",
        transactionId: "tx-tampered",
        rawPayload: {},
      },
      { repo: state.repo },
    );

    expect(res.outcome).toBe("ANOMALY");
    expect(state.donation.status).toBe(DonationStatus.PENDING);
    expect(state.program.collectedAmount).toBe(100_000);
    expect(state.auditLogs[0]?.action).toBe("PAYMENT_AMOUNT_ANOMALY");
    expect(state.webhookEvents[0]?.result).toBe(WebhookEventResult.ANOMALY);
  });

  it("ignores out-of-order / invalid transitions (PAID -> pending or expire)", async () => {
    const state = createInMemoryPaymentState(DonationStatus.PAID);
    const latePending = await processPaymentEvent(
      {
        source: "WEBHOOK",
        orderId: state.donation.orderId,
        transactionStatus: "pending",
        statusCode: "201",
        grossAmount: "50000.00",
        currency: "IDR",
        transactionId: "tx-late-pending",
        rawPayload: {},
      },
      { repo: state.repo },
    );
    expect(latePending.outcome).toBe("IGNORED");
    expect(state.donation.status).toBe(DonationStatus.PAID);

    const lateExpire = await processPaymentEvent(
      {
        source: "WEBHOOK",
        orderId: state.donation.orderId,
        transactionStatus: "expire",
        statusCode: "202",
        grossAmount: "50000.00",
        currency: "IDR",
        transactionId: "tx-late-expire",
        rawPayload: {},
      },
      { repo: state.repo },
    );
    expect(lateExpire.outcome).toBe("IGNORED");
    expect(state.donation.status).toBe(DonationStatus.PAID);
  });

  it("processes refund webhook from PAID to REFUNDED with REFUND_OUT ledger", async () => {
    const state = createInMemoryPaymentState(DonationStatus.PAID);
    const refundRes = await processPaymentEvent(
      {
        source: "WEBHOOK",
        orderId: state.donation.orderId,
        transactionStatus: "refund",
        statusCode: "200",
        grossAmount: "50000.00",
        currency: "IDR",
        transactionId: "tx-refund-1",
        rawPayload: { order_id: state.donation.orderId },
      },
      { repo: state.repo },
    );

    expect(refundRes.outcome).toBe("PROCESSED");
    expect(refundRes.status).toBe(DonationStatus.REFUNDED);
    expect(state.donation.status).toBe(DonationStatus.REFUNDED);
    expect(state.program.collectedAmount).toBe(50_000);
    expect(state.program.donorCount).toBe(1);
    expect(state.ledgerEntries).toEqual([
      { entryType: "REFUND_OUT", amount: "-50000.00" },
    ]);
  });
});
