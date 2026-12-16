import "server-only";
import { DonationStatus, Prisma, WebhookEventResult } from "@prisma/client";
import { redactAuditPayload } from "@/features/audit/services/redact";
import { prisma } from "@/lib/db/prisma";

export interface WebhookAnomalyItem {
  id: string;
  orderId: string;
  transactionStatus: string;
  providerTransactionId: string | null;
  statusCode: string | null;
  signatureValid: boolean;
  result: WebhookEventResult;
  maskedPayload: Prisma.InputJsonValue | null;
  paymentStatus: DonationStatus | null;
  paymentAmount: string | null;
  processedAt: Date | null;
  createdAt: Date;
}

export interface WebhookAnomaliesResult {
  items: WebhookAnomalyItem[];
  total: number;
  page: number;
  totalPages: number;
  counts: {
    anomaly: number;
    rejected: number;
  };
}

export interface WebhookAnomaliesRepository {
  findEvents(params: {
    result?: WebhookEventResult;
    q?: string;
    skip: number;
    take: number;
  }): Promise<{
    total: number;
    anomalyCount: number;
    rejectedCount: number;
    rows: Array<{
      id: string;
      orderId: string;
      transactionStatus: string;
      providerTransactionId: string | null;
      statusCode: string | null;
      signatureValid: boolean;
      result: WebhookEventResult;
      payload: unknown;
      processedAt: Date | null;
      createdAt: Date;
    }>;
  }>;
  findPaymentsByOrderIds(
    orderIds: string[],
  ): Promise<
    Array<{
      orderId: string;
      status: DonationStatus;
      grossAmount: { toString(): string };
    }>
  >;
}

/** Masking payload webhook sensitif (signature_key, snap_token, server_key, rekening) sebelum tampil di UI admin. */
export function maskWebhookPayload(payload: unknown): Prisma.InputJsonValue | null {
  if (payload === null || payload === undefined) return null;
  return redactAuditPayload(payload) ?? null;
}

const defaultRepo: WebhookAnomaliesRepository = {
  async findEvents({ result, q, skip, take }) {
    const allowedResults = result
      ? [result]
      : [WebhookEventResult.ANOMALY, WebhookEventResult.REJECTED];

    const where: Prisma.PaymentWebhookEventWhereInput = {
      result: { in: allowedResults },
      ...(q?.trim()
        ? {
            OR: [
              { orderId: { contains: q.trim(), mode: "insensitive" } },
              {
                providerTransactionId: {
                  contains: q.trim(),
                  mode: "insensitive",
                },
              },
            ],
          }
        : {}),
    };

    const [total, anomalyCount, rejectedCount, rows] = await Promise.all([
      prisma.paymentWebhookEvent.count({ where }),
      prisma.paymentWebhookEvent.count({
        where: { result: WebhookEventResult.ANOMALY },
      }),
      prisma.paymentWebhookEvent.count({
        where: { result: WebhookEventResult.REJECTED },
      }),
      prisma.paymentWebhookEvent.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        select: {
          id: true,
          orderId: true,
          transactionStatus: true,
          providerTransactionId: true,
          statusCode: true,
          signatureValid: true,
          result: true,
          payload: true,
          processedAt: true,
          createdAt: true,
        },
      }),
    ]);

    return { total, anomalyCount, rejectedCount, rows };
  },
  async findPaymentsByOrderIds(orderIds) {
    if (orderIds.length === 0) return [];
    return prisma.paymentTransaction.findMany({
      where: { orderId: { in: orderIds } },
      select: { orderId: true, status: true, grossAmount: true },
    });
  },
};

export async function listWebhookAnomalies(
  params: {
    result?: "ANOMALY" | "REJECTED";
    q?: string;
    page?: number;
    pageSize?: number;
  } = {},
  deps: { repo?: WebhookAnomaliesRepository } = {},
): Promise<WebhookAnomaliesResult> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const repo = deps.repo ?? defaultRepo;

  const selectedResult =
    params.result === "ANOMALY"
      ? WebhookEventResult.ANOMALY
      : params.result === "REJECTED"
        ? WebhookEventResult.REJECTED
        : undefined;

  const { total, anomalyCount, rejectedCount, rows } = await repo.findEvents({
    result: selectedResult,
    q: params.q,
    skip: (page - 1) * pageSize,
    take: pageSize,
  });

  const orderIds = Array.from(new Set(rows.map((r) => r.orderId).filter(Boolean)));
  const payments = await repo.findPaymentsByOrderIds(orderIds);
  const paymentMap = new Map(payments.map((p) => [p.orderId, p]));

  const items: WebhookAnomalyItem[] = rows.map((row) => {
    const payment = paymentMap.get(row.orderId);
    return {
      id: row.id,
      orderId: row.orderId,
      transactionStatus: row.transactionStatus,
      providerTransactionId: row.providerTransactionId,
      statusCode: row.statusCode,
      signatureValid: row.signatureValid,
      result: row.result,
      maskedPayload: maskWebhookPayload(row.payload),
      paymentStatus: payment?.status ?? null,
      paymentAmount: payment?.grossAmount.toString() ?? null,
      processedAt: row.processedAt,
      createdAt: row.createdAt,
    };
  });

  return {
    items,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    counts: {
      anomaly: anomalyCount,
      rejected: rejectedCount,
    },
  };
}
