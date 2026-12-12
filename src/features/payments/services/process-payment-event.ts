import "server-only";
import {
  AuditActorType,
  DonationStatus,
  FundType,
  LedgerEntryType,
  PaymentProvider,
  Prisma,
  WebhookEventResult,
} from "@prisma/client";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { recordLedgerEntry } from "@/features/ledger/services/record-ledger-entry";
import { prisma } from "@/lib/db/prisma";
import {
  amountsMatch,
  isValidStatusTransition,
  mapMidtransStatus,
} from "./status-map";

export interface PaymentEventInput {
  source: "WEBHOOK" | "RECONCILE";
  orderId: string;
  transactionStatus: string;
  fraudStatus?: string;
  statusCode?: string;
  grossAmount: string;
  currency?: string;
  paymentType?: string;
  transactionId?: string;
  rawPayload: Record<string, unknown>;
  ip?: string | null;
}

export interface PaymentOrderRecord {
  donation: {
    id: string;
    orderId: string;
    programId: string;
    amount: { toString(): string };
    status: DonationStatus;
    paidAt: Date | null;
  };
  payment: {
    id: string;
    currency: string;
    status: DonationStatus;
  } | null;
}

export interface PaymentEventRepository {
  findEventByDedupeKey(dedupeKey: string): Promise<{ id: string } | null>;
  recordWebhookEvent(input: {
    orderId: string;
    transactionStatus: string;
    providerTransactionId?: string;
    statusCode?: string;
    dedupeKey?: string | null;
    payload: Prisma.InputJsonValue;
    signatureValid: boolean;
    result: WebhookEventResult;
    processedAt?: Date | null;
  }): Promise<void>;
  findOrder(orderId: string): Promise<PaymentOrderRecord | null>;
  recordAnomalyAudit(input: {
    orderId: string;
    donationId: string;
    expectedAmount: string;
    receivedAmount: string;
    currency: string;
    ip?: string | null;
    actorType: AuditActorType;
  }): Promise<void>;
  applyTransition(input: {
    donationId: string;
    orderId: string;
    programId: string;
    amount: string;
    fromStatus: DonationStatus;
    toStatus: DonationStatus;
    paidAt: Date | null;
    paymentType?: string;
    providerTransactionId?: string;
    rawResponse: Prisma.InputJsonValue;
    actorType: AuditActorType;
    ip?: string | null;
    webhookEvent?: {
      transactionStatus: string;
      statusCode?: string;
      dedupeKey: string;
      payload: Prisma.InputJsonValue;
      processedAt: Date;
    };
  }): Promise<{ applied: boolean }>;
}

const SENSITIVE_RAW_KEYS = new Set(["masked_card", "saved_token_id", "signature_key"]);

function sanitizeRawPayload(raw: Record<string, unknown>): Prisma.InputJsonValue {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!SENSITIVE_RAW_KEYS.has(key)) {
      cleaned[key] = value;
    }
  }
  return cleaned as Prisma.InputJsonValue;
}

export function buildWebhookDedupeKey(input: {
  orderId: string;
  transactionStatus: string;
  transactionId?: string;
  statusCode?: string;
}): string {
  const discriminator =
    input.transactionId?.trim() || input.statusCode?.trim() || "none";
  return `${input.orderId.trim()}:${input.transactionStatus.trim().toLowerCase()}:${discriminator}`;
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

const prismaRepo: PaymentEventRepository = {
  findEventByDedupeKey: (dedupeKey) =>
    prisma.paymentWebhookEvent.findUnique({
      where: { dedupeKey },
      select: { id: true },
    }),
  recordWebhookEvent: (input) =>
    prisma.paymentWebhookEvent
      .create({
        data: {
          orderId: input.orderId,
          transactionStatus: input.transactionStatus,
          providerTransactionId: input.providerTransactionId ?? null,
          statusCode: input.statusCode ?? null,
          dedupeKey: input.dedupeKey ?? null,
          payload: input.payload,
          signatureValid: input.signatureValid,
          result: input.result,
          processedAt: input.processedAt ?? null,
        },
      })
      .then(() => undefined),
  findOrder: async (orderId) => {
    const donation = await prisma.donation.findUnique({
      where: { orderId },
      select: {
        id: true,
        orderId: true,
        programId: true,
        amount: true,
        status: true,
        paidAt: true,
        payment: {
          select: { id: true, currency: true, status: true },
        },
      },
    });
    if (!donation) return null;
    return {
      donation: {
        id: donation.id,
        orderId: donation.orderId,
        programId: donation.programId,
        amount: donation.amount,
        status: donation.status,
        paidAt: donation.paidAt,
      },
      payment: donation.payment,
    };
  },
  recordAnomalyAudit: (input) =>
    writeAuditLog(prisma, {
      actorType: input.actorType,
      action: "PAYMENT_AMOUNT_ANOMALY",
      entityType: "Donation",
      entityId: input.donationId,
      before: {
        orderId: input.orderId,
        expectedAmount: input.expectedAmount,
      },
      after: {
        receivedAmount: input.receivedAmount,
        currency: input.currency,
      },
      ip: input.ip,
    }),
  applyTransition: (input) =>
    prisma.$transaction(async (tx) => {
      const updated = await tx.donation.updateMany({
        where: { id: input.donationId, status: input.fromStatus },
        data: {
          status: input.toStatus,
          paidAt: input.paidAt,
        },
      });

      if (updated.count === 0) {
        return { applied: false };
      }

      await tx.paymentTransaction.upsert({
        where: { orderId: input.orderId },
        create: {
          orderId: input.orderId,
          provider: PaymentProvider.MIDTRANS,
          donationId: input.donationId,
          grossAmount: input.amount,
          currency: "IDR",
          status: input.toStatus,
          paymentType: input.paymentType ?? null,
          providerTransactionId: input.providerTransactionId ?? null,
          rawResponse: input.rawResponse,
        },
        update: {
          status: input.toStatus,
          paymentType: input.paymentType ?? undefined,
          providerTransactionId: input.providerTransactionId ?? undefined,
          rawResponse: input.rawResponse,
        },
      });

      if (
        input.fromStatus === DonationStatus.PENDING &&
        input.toStatus === DonationStatus.PAID
      ) {
        await tx.program.update({
          where: { id: input.programId },
          data: {
            collectedAmount: { increment: input.amount },
            donorCount: { increment: 1 },
          },
        });

        await recordLedgerEntry(tx, {
          entryType: LedgerEntryType.DONATION_IN,
          fundType: FundType.DONATION,
          amount: input.amount,
          programId: input.programId,
          referenceType: "Donation",
          referenceId: input.donationId,
          description: `Donasi masuk ${input.orderId}`,
        });
      } else if (
        input.fromStatus === DonationStatus.PAID &&
        input.toStatus === DonationStatus.REFUNDED
      ) {
        await tx.program.update({
          where: { id: input.programId },
          data: {
            collectedAmount: { decrement: input.amount },
            donorCount: { decrement: 1 },
          },
        });

        await recordLedgerEntry(tx, {
          entryType: LedgerEntryType.REFUND_OUT,
          fundType: FundType.DONATION,
          amount: input.amount,
          programId: input.programId,
          referenceType: "Donation",
          referenceId: input.donationId,
          description: `Refund donasi ${input.orderId}`,
        });
      }

      await writeAuditLog(tx, {
        actorType: input.actorType,
        action: "PAYMENT_STATUS_CHANGED",
        entityType: "Donation",
        entityId: input.donationId,
        before: { status: input.fromStatus },
        after: {
          status: input.toStatus,
          paymentType: input.paymentType ?? null,
          providerTransactionId: input.providerTransactionId ?? null,
        },
        ip: input.ip,
      });

      if (input.webhookEvent) {
        await tx.paymentWebhookEvent.create({
          data: {
            orderId: input.orderId,
            transactionStatus: input.webhookEvent.transactionStatus,
            providerTransactionId: input.providerTransactionId ?? null,
            statusCode: input.webhookEvent.statusCode ?? null,
            dedupeKey: input.webhookEvent.dedupeKey,
            payload: input.webhookEvent.payload,
            signatureValid: true,
            result: WebhookEventResult.PROCESSED,
            processedAt: input.webhookEvent.processedAt,
          },
        });
      }

      return { applied: true };
    }),
};

export interface ProcessPaymentResult {
  outcome:
    | "PROCESSED"
    | "DUPLICATE"
    | "NOT_FOUND"
    | "ANOMALY"
    | "IGNORED";
  status?: DonationStatus;
  paymentType?: string | null;
  paidAt?: Date | null;
}

export async function recordRejectedWebhookEvent(
  input: {
    orderId: string;
    transactionStatus: string;
    transactionId?: string;
    statusCode?: string;
    rawPayload: Record<string, unknown>;
  },
  repo: PaymentEventRepository = prismaRepo,
): Promise<void> {
  await repo.recordWebhookEvent({
    orderId: input.orderId || "unknown",
    transactionStatus: input.transactionStatus || "unknown",
    providerTransactionId: input.transactionId,
    statusCode: input.statusCode,
    dedupeKey: null,
    payload: sanitizeRawPayload(input.rawPayload),
    signatureValid: false,
    result: WebhookEventResult.REJECTED,
    processedAt: null,
  });
}

async function recordWebhookOutcomeSafe(
  repo: PaymentEventRepository,
  data: Parameters<PaymentEventRepository["recordWebhookEvent"]>[0],
): Promise<void> {
  try {
    await repo.recordWebhookEvent(data);
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      throw error;
    }
  }
}

export async function processPaymentEvent(
  input: PaymentEventInput,
  deps: { repo?: PaymentEventRepository; now?: () => Date } = {},
): Promise<ProcessPaymentResult> {
  const repo = deps.repo ?? prismaRepo;
  const now = (deps.now ?? (() => new Date()))();
  const actorType =
    input.source === "WEBHOOK" ? AuditActorType.WEBHOOK : AuditActorType.SYSTEM;
  const dedupeKey = buildWebhookDedupeKey(input);
  const sanitizedPayload = sanitizeRawPayload(input.rawPayload);

  if (input.source === "WEBHOOK") {
    const seen = await repo.findEventByDedupeKey(dedupeKey);
    if (seen) {
      return { outcome: "DUPLICATE" };
    }
  }

  const record = await repo.findOrder(input.orderId);
  if (!record) {
    return { outcome: "NOT_FOUND" };
  }

  const dbAmount = record.donation.amount.toString();
  const expectedCurrency = record.payment?.currency ?? "IDR";
  const incomingCurrency = (input.currency ?? "IDR").trim().toUpperCase();

  if (!amountsMatch(dbAmount, input.grossAmount) || incomingCurrency !== expectedCurrency) {
    console.warn("[payment] Anomali nominal atau mata uang terdeteksi", {
      orderId: input.orderId,
      source: input.source,
    });
    await repo.recordAnomalyAudit({
      orderId: input.orderId,
      donationId: record.donation.id,
      expectedAmount: dbAmount,
      receivedAmount: input.grossAmount,
      currency: incomingCurrency,
      ip: input.ip,
      actorType,
    });
    if (input.source === "WEBHOOK") {
      await recordWebhookOutcomeSafe(repo, {
        orderId: input.orderId,
        transactionStatus: input.transactionStatus,
        providerTransactionId: input.transactionId,
        statusCode: input.statusCode,
        dedupeKey,
        payload: sanitizedPayload,
        signatureValid: true,
        result: WebhookEventResult.ANOMALY,
        processedAt: now,
      });
    }
    return {
      outcome: "ANOMALY",
      status: record.donation.status,
      paidAt: record.donation.paidAt,
    };
  }

  const targetStatus = mapMidtransStatus(
    input.transactionStatus,
    input.fraudStatus,
  );
  if (
    !targetStatus ||
    targetStatus === record.donation.status ||
    !isValidStatusTransition(record.donation.status, targetStatus)
  ) {
    if (input.source === "WEBHOOK") {
      await recordWebhookOutcomeSafe(repo, {
        orderId: input.orderId,
        transactionStatus: input.transactionStatus,
        providerTransactionId: input.transactionId,
        statusCode: input.statusCode,
        dedupeKey,
        payload: sanitizedPayload,
        signatureValid: true,
        result: WebhookEventResult.IGNORED,
        processedAt: now,
      });
    }
    return {
      outcome: "IGNORED",
      status: record.donation.status,
      paidAt: record.donation.paidAt,
    };
  }

  const nextPaidAt =
    targetStatus === DonationStatus.PAID
      ? (record.donation.paidAt ?? now)
      : record.donation.paidAt;

  try {
    const result = await repo.applyTransition({
      donationId: record.donation.id,
      orderId: record.donation.orderId,
      programId: record.donation.programId,
      amount: dbAmount,
      fromStatus: record.donation.status,
      toStatus: targetStatus,
      paidAt: nextPaidAt,
      paymentType: input.paymentType,
      providerTransactionId: input.transactionId,
      rawResponse: sanitizedPayload,
      actorType,
      ip: input.ip,
      webhookEvent:
        input.source === "WEBHOOK"
          ? {
              transactionStatus: input.transactionStatus,
              statusCode: input.statusCode,
              dedupeKey,
              payload: sanitizedPayload,
              processedAt: now,
            }
          : undefined,
    });

    if (!result.applied) {
      return {
        outcome: "DUPLICATE",
        status: record.donation.status,
        paidAt: record.donation.paidAt,
      };
    }
  } catch (error) {
    if (input.source === "WEBHOOK" && isUniqueConstraintError(error)) {
      return { outcome: "DUPLICATE" };
    }
    throw error;
  }

  return {
    outcome: "PROCESSED",
    status: targetStatus,
    paymentType: input.paymentType ?? null,
    paidAt: nextPaidAt,
  };
}
