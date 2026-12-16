import "server-only";
import {
  AuditActorType,
  DonationStatus,
  FundType,
  LedgerEntryType,
  PaymentProvider,
  PrayerStatus,
  Prisma,
  ProgramCategoryType,
  WebhookEventResult,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { confirmDonationAttribution } from "@/features/fundraisers/services/attribute-donation";
import { recalculateProgramCollectedAmount } from "@/features/ledger/services/recalculate-program-total";
import { recordLedgerEntry } from "@/features/ledger/services/record-ledger-entry";
import { dispatchTransactionReceipt } from "@/features/notifications/services/dispatch-transaction-receipt";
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

export type PaymentOrderEntityType = "DONATION" | "ZAKAT" | "FIDYAH_KAFARAT";

export interface PaymentOrderRecord {
  entityType: PaymentOrderEntityType;
  entityId: string;
  orderId: string;
  programId?: string;
  programCategoryType?: ProgramCategoryType;
  donorUserId?: string | null;
  fundraiserReferralId?: string | null;
  amount: { toString(): string };
  status: DonationStatus;
  paidAt: Date | null;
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
    entityType: PaymentOrderEntityType;
    entityId: string;
    expectedAmount: string;
    receivedAmount: string;
    currency: string;
    ip?: string | null;
    actorType: AuditActorType;
  }): Promise<void>;
  applyTransition(input: {
    entityType: PaymentOrderEntityType;
    entityId: string;
    orderId: string;
    programId?: string;
    programCategoryType?: ProgramCategoryType;
    donorUserId?: string | null;
    fundraiserReferralId?: string | null;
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
    // Tentukan entitas utama dari relasi PaymentTransaction sebelum fallback tabel transaksi.
    const payment = await prisma.paymentTransaction.findUnique({
      where: { orderId },
      select: {
        id: true,
        currency: true,
        status: true,
        donation: {
          select: {
            id: true,
            orderId: true,
            programId: true,
            userId: true,
            fundraiserReferralId: true,
            amount: true,
            status: true,
            paidAt: true,
            program: {
              select: {
                category: { select: { type: true } },
              },
            },
          },
        },
        zakatTransaction: {
          select: {
            id: true,
            orderId: true,
            amount: true,
            status: true,
            paidAt: true,
          },
        },
        fidyahTransaction: {
          select: {
            id: true,
            orderId: true,
            amount: true,
            status: true,
            paidAt: true,
          },
        },
      },
    });

    if (payment?.donation) {
      return {
        entityType: "DONATION",
        entityId: payment.donation.id,
        orderId: payment.donation.orderId,
        programId: payment.donation.programId,
        programCategoryType: payment.donation.program.category.type,
        donorUserId: payment.donation.userId,
        fundraiserReferralId: payment.donation.fundraiserReferralId,
        amount: payment.donation.amount,
        status: payment.donation.status,
        paidAt: payment.donation.paidAt,
        payment: {
          id: payment.id,
          currency: payment.currency,
          status: payment.status,
        },
      };
    }

    if (payment?.zakatTransaction) {
      return {
        entityType: "ZAKAT",
        entityId: payment.zakatTransaction.id,
        orderId: payment.zakatTransaction.orderId,
        amount: payment.zakatTransaction.amount,
        status: payment.zakatTransaction.status,
        paidAt: payment.zakatTransaction.paidAt,
        payment: {
          id: payment.id,
          currency: payment.currency,
          status: payment.status,
        },
      };
    }

    if (payment?.fidyahTransaction) {
      return {
        entityType: "FIDYAH_KAFARAT",
        entityId: payment.fidyahTransaction.id,
        orderId: payment.fidyahTransaction.orderId,
        amount: payment.fidyahTransaction.amount,
        status: payment.fidyahTransaction.status,
        paidAt: payment.fidyahTransaction.paidAt,
        payment: {
          id: payment.id,
          currency: payment.currency,
          status: payment.status,
        },
      };
    }

    const donation = await prisma.donation.findUnique({
      where: { orderId },
      select: {
        id: true,
        orderId: true,
        programId: true,
        userId: true,
        fundraiserReferralId: true,
        amount: true,
        status: true,
        paidAt: true,
        program: {
          select: {
            category: { select: { type: true } },
          },
        },
      },
    });
    if (donation) {
      return {
        entityType: "DONATION",
        entityId: donation.id,
        orderId: donation.orderId,
        programId: donation.programId,
        programCategoryType: donation.program.category.type,
        donorUserId: donation.userId,
        fundraiserReferralId: donation.fundraiserReferralId,
        amount: donation.amount,
        status: donation.status,
        paidAt: donation.paidAt,
        payment: null,
      };
    }

    const zakat = await prisma.zakatTransaction.findUnique({
      where: { orderId },
      select: {
        id: true,
        orderId: true,
        amount: true,
        status: true,
        paidAt: true,
      },
    });
    if (zakat) {
      return {
        entityType: "ZAKAT",
        entityId: zakat.id,
        orderId: zakat.orderId,
        amount: zakat.amount,
        status: zakat.status,
        paidAt: zakat.paidAt,
        payment: null,
      };
    }

    const fidyah = await prisma.fidyahKafaratTransaction.findUnique({
      where: { orderId },
      select: {
        id: true,
        orderId: true,
        amount: true,
        status: true,
        paidAt: true,
      },
    });
    if (fidyah) {
      return {
        entityType: "FIDYAH_KAFARAT",
        entityId: fidyah.id,
        orderId: fidyah.orderId,
        amount: fidyah.amount,
        status: fidyah.status,
        paidAt: fidyah.paidAt,
        payment: null,
      };
    }

    return null;
  },
  recordAnomalyAudit: (input) =>
    writeAuditLog(prisma, {
      actorType: input.actorType,
      action: AUDIT_ACTIONS.PAYMENT_AMOUNT_ANOMALY,
      entityType:
        input.entityType === "ZAKAT"
          ? "ZakatTransaction"
          : input.entityType === "FIDYAH_KAFARAT"
            ? "FidyahKafaratTransaction"
            : "Donation",
      entityId: input.entityId,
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
      const updated =
        input.entityType === "ZAKAT"
          ? await tx.zakatTransaction.updateMany({
              where: { id: input.entityId, status: input.fromStatus },
              data: {
                status: input.toStatus,
                paidAt: input.paidAt,
              },
            })
          : input.entityType === "FIDYAH_KAFARAT"
            ? await tx.fidyahKafaratTransaction.updateMany({
                where: { id: input.entityId, status: input.fromStatus },
                data: {
                  status: input.toStatus,
                  paidAt: input.paidAt,
                },
              })
            : await tx.donation.updateMany({
                where: { id: input.entityId, status: input.fromStatus },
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
          donationId: input.entityType === "DONATION" ? input.entityId : null,
          zakatTransactionId:
            input.entityType === "ZAKAT" ? input.entityId : null,
          fidyahTransactionId:
            input.entityType === "FIDYAH_KAFARAT" ? input.entityId : null,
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

      const isFirstPaid =
        input.fromStatus === DonationStatus.PENDING &&
        input.toStatus === DonationStatus.PAID;
      const isRefund =
        input.fromStatus === DonationStatus.PAID &&
        input.toStatus === DonationStatus.REFUNDED;

      if (input.entityType === "DONATION" && input.programId) {
        const isZakatProgram =
          input.programCategoryType === ProgramCategoryType.ZAKAT;
        const fundType = isZakatProgram ? FundType.ZAKAT : FundType.DONATION;
        if (isFirstPaid) {
          await tx.program.update({
            where: { id: input.programId },
            data: {
              collectedAmount: { increment: input.amount },
              donorCount: { increment: 1 },
            },
          });
          await recordLedgerEntry(tx, {
            entryType: isZakatProgram
              ? LedgerEntryType.ZAKAT_IN
              : LedgerEntryType.DONATION_IN,
            fundType,
            amount: input.amount,
            programId: input.programId,
            referenceType: "Donation",
            referenceId: input.entityId,
            description: `${isZakatProgram ? "Zakat program" : "Donasi"} masuk ${input.orderId}`,
          });
          if (input.fundraiserReferralId) {
            await confirmDonationAttribution(tx, {
              donationId: input.entityId,
              programId: input.programId,
              donorUserId: input.donorUserId,
              fundraiserReferralId: input.fundraiserReferralId,
            });
          }
        } else if (isRefund) {
          await recordLedgerEntry(tx, {
            entryType: LedgerEntryType.REFUND_OUT,
            fundType,
            amount: input.amount,
            programId: input.programId,
            referenceType: "Donation",
            referenceId: input.entityId,
            description: `Refund ${isZakatProgram ? "zakat program" : "donasi"} ${input.orderId}`,
          });
          await recalculateProgramCollectedAmount(tx, input.programId);
          await tx.fundraiserAttribution.deleteMany({
            where: { donationId: input.entityId },
          });
          await tx.donationPrayer.updateMany({
            where: {
              donationId: input.entityId,
              status: PrayerStatus.APPROVED,
            },
            data: {
              status: PrayerStatus.REJECTED,
              rejectionReason: "Donasi dikembalikan (refund).",
            },
          });
        }
      } else if (input.entityType === "ZAKAT") {
        // Zakat dicatat terpisah di ledger ZAKAT dan tidak mengubah Program.collectedAmount.
        if (isFirstPaid) {
          await recordLedgerEntry(tx, {
            entryType: LedgerEntryType.ZAKAT_IN,
            fundType: FundType.ZAKAT,
            amount: input.amount,
            programId: null,
            referenceType: "ZakatTransaction",
            referenceId: input.entityId,
            description: `Zakat masuk ${input.orderId}`,
          });
        } else if (isRefund) {
          await recordLedgerEntry(tx, {
            entryType: LedgerEntryType.REFUND_OUT,
            fundType: FundType.ZAKAT,
            amount: input.amount,
            programId: null,
            referenceType: "ZakatTransaction",
            referenceId: input.entityId,
            description: `Refund zakat ${input.orderId}`,
          });
        }
      } else if (input.entityType === "FIDYAH_KAFARAT") {
        if (isFirstPaid) {
          await recordLedgerEntry(tx, {
            entryType: LedgerEntryType.FIDYAH_KAFARAT_IN,
            fundType: FundType.FIDYAH_KAFARAT,
            amount: input.amount,
            programId: null,
            referenceType: "FidyahKafaratTransaction",
            referenceId: input.entityId,
            description: `Fidyah/Kafarat masuk ${input.orderId}`,
          });
        } else if (isRefund) {
          await recordLedgerEntry(tx, {
            entryType: LedgerEntryType.REFUND_OUT,
            fundType: FundType.FIDYAH_KAFARAT,
            amount: input.amount,
            programId: null,
            referenceType: "FidyahKafaratTransaction",
            referenceId: input.entityId,
            description: `Refund fidyah/kafarat ${input.orderId}`,
          });
        }
      }

      await writeAuditLog(tx, {
        actorType: input.actorType,
        action: AUDIT_ACTIONS.PAYMENT_STATUS_CHANGED,
        entityType:
          input.entityType === "ZAKAT"
            ? "ZakatTransaction"
            : input.entityType === "FIDYAH_KAFARAT"
              ? "FidyahKafaratTransaction"
              : "Donation",
        entityId: input.entityId,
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
  deps: {
    repo?: PaymentEventRepository;
    now?: () => Date;
    onPaidSettled?: (orderId: string) => Promise<unknown> | void;
  } = {},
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

  const dbAmount = record.amount.toString();
  const expectedCurrency = record.payment?.currency ?? "IDR";
  const incomingCurrency = (input.currency ?? "IDR").trim().toUpperCase();

  if (!amountsMatch(dbAmount, input.grossAmount) || incomingCurrency !== expectedCurrency) {
    console.warn("[payment] Anomali nominal atau mata uang terdeteksi", {
      orderId: input.orderId,
      source: input.source,
    });
    await repo.recordAnomalyAudit({
      orderId: input.orderId,
      entityType: record.entityType,
      entityId: record.entityId,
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
      status: record.status,
      paidAt: record.paidAt,
    };
  }

  const targetStatus = mapMidtransStatus(
    input.transactionStatus,
    input.fraudStatus,
  );
  if (
    !targetStatus ||
    targetStatus === record.status ||
    !isValidStatusTransition(record.status, targetStatus)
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
      status: record.status,
      paidAt: record.paidAt,
    };
  }

  const nextPaidAt =
    targetStatus === DonationStatus.PAID
      ? (record.paidAt ?? now)
      : record.paidAt;

  try {
    const result = await repo.applyTransition({
      entityType: record.entityType,
      entityId: record.entityId,
      orderId: record.orderId,
      programId: record.programId,
      programCategoryType: record.programCategoryType,
      donorUserId: record.donorUserId,
      fundraiserReferralId: record.fundraiserReferralId,
      amount: dbAmount,
      fromStatus: record.status,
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
        status: record.status,
        paidAt: record.paidAt,
      };
    }
  } catch (error) {
    if (input.source === "WEBHOOK" && isUniqueConstraintError(error)) {
      return { outcome: "DUPLICATE" };
    }
    throw error;
  }

  if (targetStatus === DonationStatus.PAID) {
    const notifyPaid =
      deps.onPaidSettled ??
      (!deps.repo ? (id: string) => dispatchTransactionReceipt(id) : undefined);
    if (notifyPaid) {
      // Non-blocking agar webhook Midtrans tetap cepat mengembalikan 200 OK.
      void Promise.resolve(notifyPaid(record.orderId)).catch((err) => {
        console.warn("[payment] Gagal memicu notifikasi bukti bayar", {
          orderId: record.orderId,
          error: err instanceof Error ? err.message : "unknown",
        });
      });
    }
  }

  return {
    outcome: "PROCESSED",
    status: targetStatus,
    paymentType: input.paymentType ?? null,
    paidAt: nextPaidAt,
  };
}
