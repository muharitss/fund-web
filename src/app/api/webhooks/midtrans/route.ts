import { NextResponse } from "next/server";
import {
  processPaymentEvent,
  recordRejectedWebhookEvent,
} from "@/features/payments/services/process-payment-event";
import { verifyMidtransSignature } from "@/features/payments/services/verify-signature";
import { createLogger } from "@/lib/logger";
import { extractClientIp } from "@/lib/utils/rate-limit";

const webhookLogger = createLogger("webhook/midtrans");

interface MidtransWebhookPayload {
  order_id?: unknown;
  status_code?: unknown;
  gross_amount?: unknown;
  signature_key?: unknown;
  transaction_status?: unknown;
  fraud_status?: unknown;
  payment_type?: unknown;
  transaction_id?: unknown;
  currency?: unknown;
  merchant_id?: unknown;
}

function asString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export async function POST(request: Request) {
  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json(
      { error: "Gagal membaca payload webhook." },
      { status: 400 },
    );
  }

  let parsedUnknown: unknown;
  try {
    parsedUnknown = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { error: "Payload webhook bukan JSON valid." },
      { status: 400 },
    );
  }

  if (
    typeof parsedUnknown !== "object" ||
    parsedUnknown === null ||
    Array.isArray(parsedUnknown)
  ) {
    return NextResponse.json(
      { error: "Struktur payload webhook tidak valid." },
      { status: 400 },
    );
  }

  const payload = parsedUnknown as MidtransWebhookPayload;
  const rawRecord = parsedUnknown as Record<string, unknown>;
  const orderId = asString(payload.order_id).trim();
  const statusCode = asString(payload.status_code).trim();
  const grossAmount = asString(payload.gross_amount).trim();
  const signatureKey = asString(payload.signature_key).trim();
  const transactionStatus = asString(payload.transaction_status).trim();
  const transactionId = asString(payload.transaction_id).trim() || undefined;

  if (!orderId || !statusCode || !grossAmount || !transactionStatus) {
    return NextResponse.json(
      { error: "Field wajib webhook tidak lengkap." },
      { status: 400 },
    );
  }

  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim() ?? "";
  const signatureValid = verifyMidtransSignature({
    orderId,
    statusCode,
    grossAmount,
    signatureKey,
    serverKey,
  });

  if (!signatureValid) {
    webhookLogger.warn("Signature tidak valid", {
      orderId,
      meta: {
        hasSignatureKey: Boolean(signatureKey),
        signatureLength: signatureKey.length,
        merchantId: asString(payload.merchant_id).trim() || undefined,
      },
    });
    await recordRejectedWebhookEvent({
      orderId,
      transactionStatus,
      transactionId,
      statusCode,
      rawPayload: rawRecord,
    }).catch((err) =>
      webhookLogger.error("Gagal mencatat event REJECTED", {
        orderId,
        meta: { err },
      }),
    );
    return NextResponse.json(
      { error: "Signature tidak valid." },
      { status: 401 },
    );
  }

  if (orderId.startsWith("payment_notif_test_")) {
    webhookLogger.info("Test notification Midtrans diterima", { orderId });
    return NextResponse.json(
      {
        status: "ok",
        outcome: "TEST_NOTIFICATION",
      },
      { status: 200 },
    );
  }

  try {
    const result = await processPaymentEvent({
      source: "WEBHOOK",
      orderId,
      transactionStatus,
      fraudStatus: asString(payload.fraud_status) || undefined,
      statusCode,
      grossAmount,
      currency: asString(payload.currency) || undefined,
      paymentType: asString(payload.payment_type) || undefined,
      transactionId,
      rawPayload: rawRecord,
      ip: extractClientIp(request.headers),
    });

    if (result.outcome === "NOT_FOUND") {
      webhookLogger.warn("Order tidak ditemukan", { orderId });
      return NextResponse.json(
        { error: "Transaksi tidak ditemukan." },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        status: "ok",
        outcome: result.outcome,
      },
      { status: 200 },
    );
  } catch (error) {
    webhookLogger.error("Gagal memproses webhook", {
      orderId,
      meta: { error },
    });
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses notifikasi." },
      { status: 500 },
    );
  }
}
