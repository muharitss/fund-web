import "server-only";
import { DonationStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  getPaymentGateway,
  MidtransConfigError,
  PaymentGatewayError,
  type PaymentGateway,
} from "@/lib/midtrans";
import { isAllowedRequestOrigin } from "@/lib/security/origin";
import {
  buildRateLimitExceededHeaders,
  checkReconcileRateLimit,
  extractClientIp,
  getDefaultRateLimitStore,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";
import { reconcileRequestSchema } from "@/lib/validations/donation";
import {
  processPaymentEvent,
  type PaymentEventRepository,
} from "./process-payment-event";

export interface ReconcileOrderRecord {
  orderId: string;
  status: DonationStatus;
  paidAt: Date | null;
  paymentType: string | null;
  amount?: string;
  createdAt?: Date;
  expiresAt?: Date | null;
}

export interface ReconcileRepository {
  findOrderSummary(orderId: string): Promise<ReconcileOrderRecord | null>;
}

const prismaReconcileRepo: ReconcileRepository = {
  findOrderSummary: async (orderId) => {
    const payment = await prisma.paymentTransaction.findUnique({
      where: { orderId },
      select: {
        paymentType: true,
        expiresAt: true,
        donation: {
          select: { orderId: true, status: true, paidAt: true, amount: true, createdAt: true },
        },
        zakatTransaction: {
          select: { orderId: true, status: true, paidAt: true, amount: true, createdAt: true },
        },
        fidyahTransaction: {
          select: { orderId: true, status: true, paidAt: true, amount: true, createdAt: true },
        },
      },
    });
    if (payment?.donation) {
      return {
        orderId: payment.donation.orderId,
        status: payment.donation.status,
        paidAt: payment.donation.paidAt,
        paymentType: payment.paymentType,
        amount: payment.donation.amount.toString(),
        createdAt: payment.donation.createdAt,
        expiresAt: payment.expiresAt,
      };
    }
    if (payment?.zakatTransaction) {
      return {
        orderId: payment.zakatTransaction.orderId,
        status: payment.zakatTransaction.status,
        paidAt: payment.zakatTransaction.paidAt,
        paymentType: payment.paymentType,
        amount: payment.zakatTransaction.amount.toString(),
        createdAt: payment.zakatTransaction.createdAt,
        expiresAt: payment.expiresAt,
      };
    }
    if (payment?.fidyahTransaction) {
      return {
        orderId: payment.fidyahTransaction.orderId,
        status: payment.fidyahTransaction.status,
        paidAt: payment.fidyahTransaction.paidAt,
        paymentType: payment.paymentType,
        amount: payment.fidyahTransaction.amount.toString(),
        createdAt: payment.fidyahTransaction.createdAt,
        expiresAt: payment.expiresAt,
      };
    }

    const donation = await prisma.donation.findUnique({
      where: { orderId },
      select: { orderId: true, status: true, paidAt: true, amount: true, createdAt: true },
    });
    if (donation) {
      return {
        orderId: donation.orderId,
        status: donation.status,
        paidAt: donation.paidAt,
        paymentType: null,
        amount: donation.amount.toString(),
        createdAt: donation.createdAt,
        expiresAt: null,
      };
    }

    const zakat = await prisma.zakatTransaction.findUnique({
      where: { orderId },
      select: { orderId: true, status: true, paidAt: true, amount: true, createdAt: true },
    });
    if (zakat) {
      return {
        orderId: zakat.orderId,
        status: zakat.status,
        paidAt: zakat.paidAt,
        paymentType: null,
        amount: zakat.amount.toString(),
        createdAt: zakat.createdAt,
        expiresAt: null,
      };
    }

    const fidyah = await prisma.fidyahKafaratTransaction.findUnique({
      where: { orderId },
      select: { orderId: true, status: true, paidAt: true, amount: true, createdAt: true },
    });
    if (!fidyah) return null;
    return {
      orderId: fidyah.orderId,
      status: fidyah.status,
      paidAt: fidyah.paidAt,
      paymentType: null,
      amount: fidyah.amount.toString(),
      createdAt: fidyah.createdAt,
      expiresAt: null,
    };
  },
};

export interface ReconcileDeps {
  reconcileRepo?: ReconcileRepository;
  eventRepo?: PaymentEventRepository;
  gateway?: PaymentGateway;
  now?: () => Date;
  expireAbandonedAfterMs?: number;
}

export type ReconcileResult =
  | {
      ok: true;
      orderId: string;
      status: DonationStatus;
      paymentType: string | null;
      paidAt: Date | null;
    }
  | { ok: false; statusCode: 404 | 500 | 502; message: string };

const TERMINAL_NO_CHECK_STATUSES = new Set<DonationStatus>([
  DonationStatus.FAILED,
  DonationStatus.EXPIRED,
  DonationStatus.CANCELLED,
  DonationStatus.REFUNDED,
]);

export async function reconcileTransaction(
  orderId: string,
  ip?: string | null,
  deps: ReconcileDeps = {},
): Promise<ReconcileResult> {
  const repo = deps.reconcileRepo ?? prismaReconcileRepo;
  const existing = await repo.findOrderSummary(orderId);
  if (!existing) {
    return {
      ok: false,
      statusCode: 404,
      message: "Transaksi tidak ditemukan.",
    };
  }

  if (TERMINAL_NO_CHECK_STATUSES.has(existing.status)) {
    return {
      ok: true,
      orderId: existing.orderId,
      status: existing.status,
      paymentType: existing.paymentType,
      paidAt: existing.paidAt,
    };
  }

  let gateway: PaymentGateway;
  try {
    gateway = deps.gateway ?? getPaymentGateway();
  } catch (error) {
    if (error instanceof MidtransConfigError) {
      return {
        ok: false,
        statusCode: 500,
        message: "Layanan pembayaran belum dikonfigurasi.",
      };
    }
    throw error;
  }

  if (gateway.mode === "mock") {
    return {
      ok: true,
      orderId: existing.orderId,
      status: existing.status,
      paymentType: existing.paymentType,
      paidAt: existing.paidAt,
    };
  }

  try {
    const remote = await gateway.getTransactionStatus(orderId);
    const processed = await processPaymentEvent(
      {
        source: "RECONCILE",
        orderId: remote.orderId,
        transactionStatus: remote.transactionStatus,
        fraudStatus: remote.fraudStatus,
        statusCode: remote.statusCode,
        grossAmount: remote.grossAmount,
        currency: remote.currency,
        paymentType: remote.paymentType,
        transactionId: remote.transactionId,
        rawPayload: remote.raw,
        ip,
      },
      { repo: deps.eventRepo, now: deps.now },
    );

    const latest = await repo.findOrderSummary(orderId);
    return {
      ok: true,
      orderId,
      status: latest?.status ?? processed.status ?? existing.status,
      paymentType: latest?.paymentType ?? existing.paymentType,
      paidAt: latest?.paidAt ?? existing.paidAt,
    };
  } catch (error) {
    if (error instanceof PaymentGatewayError) {
      if (error.statusCode === 404) {
        const now = (deps.now ?? (() => new Date()))();
        const isPastSnapExpiry = Boolean(
          existing.expiresAt && existing.expiresAt <= now,
        );
        const isPastAbandonedAge = Boolean(
          deps.expireAbandonedAfterMs &&
            existing.createdAt &&
            now.getTime() - existing.createdAt.getTime() >=
              deps.expireAbandonedAfterMs,
        );

        if (
          existing.status === DonationStatus.PENDING &&
          existing.amount &&
          (isPastSnapExpiry || isPastAbandonedAge)
        ) {
          const expired = await processPaymentEvent(
            {
              source: "RECONCILE",
              orderId: existing.orderId,
              transactionStatus: "expire",
              statusCode: "404",
              grossAmount: existing.amount,
              currency: "IDR",
              rawPayload: { reason: "abandoned_404_expired" },
              ip,
            },
            { repo: deps.eventRepo, now: deps.now },
          );
          const latest = await repo.findOrderSummary(orderId);
          return {
            ok: true,
            orderId: existing.orderId,
            status: latest?.status ?? expired.status ?? DonationStatus.EXPIRED,
            paymentType: latest?.paymentType ?? existing.paymentType,
            paidAt: latest?.paidAt ?? existing.paidAt,
          };
        }

        return {
          ok: true,
          orderId: existing.orderId,
          status: existing.status,
          paymentType: existing.paymentType,
          paidAt: existing.paidAt,
        };
      }
      return {
        ok: false,
        statusCode: 502,
        message: "Gagal memeriksa status ke penyedia pembayaran.",
      };
    }
    throw error;
  }
}

export interface ReconcileHandlerDeps {
  rateLimitStore?: AnyRateLimitStore;
  reconcile?: typeof reconcileTransaction;
}

export async function handleReconcileRequest(
  request: Request,
  deps: ReconcileHandlerDeps = {},
) {
  if (!isAllowedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Origin permintaan tidak diizinkan." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }

  const parsed = reconcileRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "orderId tidak valid." },
      { status: 400 },
    );
  }

  const ip = extractClientIp(request.headers);
  const limit = await checkReconcileRateLimit(
    ip,
    parsed.data.orderId,
    deps.rateLimitStore ?? getDefaultRateLimitStore(),
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu sering memeriksa status. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      },
      {
        status: 429,
        headers: buildRateLimitExceededHeaders(limit.retryAfterSeconds),
      },
    );
  }

  try {
    const runReconcile = deps.reconcile ?? reconcileTransaction;
    const result = await runReconcile(parsed.data.orderId, ip);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.message },
        { status: result.statusCode },
      );
    }

    return NextResponse.json(
      {
        orderId: result.orderId,
        status: result.status,
        paymentType: result.paymentType,
        paidAt: result.paidAt,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("[payments/reconcile] Gagal rekonsiliasi transaksi", error);
    return NextResponse.json(
      { error: "Gagal memeriksa status pembayaran." },
      { status: 500 },
    );
  }
}
