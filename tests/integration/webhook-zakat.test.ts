import {
  DonationStatus,
  FundType,
  LedgerEntryType,
  WebhookEventResult,
  type AuditActorType,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createSnapForOrder,
  type CreateSnapRepository,
} from "@/features/payments/services/create-snap";
import {
  processPaymentEvent,
  type PaymentEventRepository,
} from "@/features/payments/services/process-payment-event";
import type { PaymentGateway } from "@/lib/midtrans";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

function createInMemoryZakatPaymentState() {
  const programUntouched = { id: "prog_1", collectedAmount: 100_000, donorCount: 2 };
  const zakat = {
    id: "zkt_1",
    orderId: "ZKT-20261212-TESTZKT001",
    amount: "250000.00",
    status: DonationStatus.PENDING as DonationStatus,
    paidAt: null as Date | null,
  };
  const webhookEvents: Array<{
    orderId: string;
    dedupeKey: string | null;
    result: WebhookEventResult;
  }> = [];
  const ledgerEntries: Array<{
    entryType: LedgerEntryType;
    fundType: FundType;
    programId: string | null;
    amount: string;
  }> = [];
  const auditLogs: Array<{
    action: string;
    entityType: string;
    actorType: AuditActorType;
  }> = [];

  const repo: PaymentEventRepository = {
    async findEventByDedupeKey(dedupeKey) {
      return webhookEvents.some((e) => e.dedupeKey === dedupeKey)
        ? { id: dedupeKey }
        : null;
    },
    async recordWebhookEvent(input) {
      webhookEvents.push({
        orderId: input.orderId,
        dedupeKey: input.dedupeKey ?? null,
        result: input.result,
      });
    },
    async findOrder(orderId) {
      if (orderId !== zakat.orderId) return null;
      return {
        entityType: "ZAKAT",
        entityId: zakat.id,
        orderId: zakat.orderId,
        amount: { toString: () => zakat.amount },
        status: zakat.status,
        paidAt: zakat.paidAt,
        payment: { id: "pay_zkt_1", currency: "IDR", status: zakat.status },
      };
    },
    async recordAnomalyAudit(input) {
      auditLogs.push({
        action: "PAYMENT_AMOUNT_ANOMALY",
        entityType: input.entityType === "ZAKAT" ? "ZakatTransaction" : "Donation",
        actorType: input.actorType,
      });
    },
    async applyTransition(input) {
      if (zakat.status !== input.fromStatus) return { applied: false };
      zakat.status = input.toStatus;
      zakat.paidAt = input.paidAt;

      if (
        input.entityType === "ZAKAT" &&
        input.fromStatus === DonationStatus.PENDING &&
        input.toStatus === DonationStatus.PAID
      ) {
        ledgerEntries.push({
          entryType: LedgerEntryType.ZAKAT_IN,
          fundType: FundType.ZAKAT,
          programId: null,
          amount: input.amount,
        });
      }

      auditLogs.push({
        action: "PAYMENT_STATUS_CHANGED",
        entityType: "ZakatTransaction",
        actorType: input.actorType,
      });

      if (input.webhookEvent) {
        webhookEvents.push({
          orderId: input.orderId,
          dedupeKey: input.webhookEvent.dedupeKey,
          result: WebhookEventResult.PROCESSED,
        });
      }

      return { applied: true };
    },
  };

  return { repo, zakat, programUntouched, webhookEvents, ledgerEntries, auditLogs };
}

describe("Zakat Snap & webhook payment integration", () => {
  it("creates Snap token for ZakatTransaction using DB amount", async () => {
    const createSnapMock = vi.fn(async () => ({
      token: "zakat-snap-token",
      redirectUrl: "https://app.sandbox.midtrans.com/snap/v2/vtweb/zakat",
      expiresAt: new Date("2026-12-13T10:00:00Z"),
    }));
    const saveSnapMock = vi.fn(async () => undefined);

    const repo: CreateSnapRepository = {
      async findOrder(query) {
        if (query.zakatTransactionId !== "zkt_1") return null;
        return {
          entityType: "ZAKAT",
          id: "zkt_1",
          orderId: "ZKT-20261212-TESTZKT001",
          amount: { toString: () => "250000.00" },
          status: DonationStatus.PENDING,
          customerName: "Ahmad",
          customerEmail: "ahmad@example.com",
          customerPhone: null,
          itemName: "Zakat Penghasilan",
          payment: null,
        };
      },
      savePaymentSnap: saveSnapMock,
    };

    const gateway: PaymentGateway = {
      mode: "midtrans",
      createSnapTransaction: createSnapMock,
      getTransactionStatus: vi.fn(),
      verifySignature: vi.fn(),
    };

    const res = await createSnapForOrder(
      { zakatTransactionId: "zkt_1" },
      { repo, gateway },
    );
    expect(res).toEqual({ ok: true, snapToken: "zakat-snap-token" });
    expect(createSnapMock).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: "ZKT-20261212-TESTZKT001",
        grossAmount: 250000,
      }),
    );
    expect(saveSnapMock).toHaveBeenCalledWith(
      expect.objectContaining({ zakatTransactionId: "zkt_1" }),
    );
  });

  it("processes zakat PAID webhook into ZAKAT_IN ledger without touching programs and deduplicates repeats", async () => {
    const state = createInMemoryZakatPaymentState();
    const payload = {
      source: "WEBHOOK" as const,
      orderId: state.zakat.orderId,
      transactionStatus: "settlement",
      statusCode: "200",
      grossAmount: "250000.00",
      currency: "IDR",
      paymentType: "qris",
      transactionId: "tx-zkt-1",
      rawPayload: { order_id: state.zakat.orderId },
    };

    const first = await processPaymentEvent(payload, { repo: state.repo });
    expect(first.outcome).toBe("PROCESSED");
    expect(first.status).toBe(DonationStatus.PAID);
    expect(state.ledgerEntries).toEqual([
      {
        entryType: LedgerEntryType.ZAKAT_IN,
        fundType: FundType.ZAKAT,
        programId: null,
        amount: "250000.00",
      },
    ]);
    expect(state.programUntouched.collectedAmount).toBe(100_000);
    expect(state.auditLogs[0]?.entityType).toBe("ZakatTransaction");

    const second = await processPaymentEvent(payload, { repo: state.repo });
    expect(second.outcome).toBe("DUPLICATE");
    expect(state.ledgerEntries).toHaveLength(1);
  });

  it("rejects mismatched amount as ANOMALY without changing zakat status", async () => {
    const state = createInMemoryZakatPaymentState();
    const res = await processPaymentEvent(
      {
        source: "WEBHOOK",
        orderId: state.zakat.orderId,
        transactionStatus: "settlement",
        statusCode: "200",
        grossAmount: "1000.00",
        currency: "IDR",
        transactionId: "tx-zkt-tampered",
        rawPayload: {},
      },
      { repo: state.repo },
    );

    expect(res.outcome).toBe("ANOMALY");
    expect(state.zakat.status).toBe(DonationStatus.PENDING);
    expect(state.ledgerEntries).toHaveLength(0);
    expect(state.auditLogs[0]?.action).toBe("PAYMENT_AMOUNT_ANOMALY");
  });
});
