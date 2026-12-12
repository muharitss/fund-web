import { NextResponse } from "next/server";
import {
  processPaymentEvent,
  recordRejectedWebhookEvent,
} from "@/features/payments/services/process-payment-event";
import { verifyMidtransSignature } from "@/features/payments/services/verify-signature";
import { extractClientIp } from "@/lib/utils/rate-limit";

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
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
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
    console.warn("[webhook/midtrans] Signature tidak valid", { orderId });
    await recordRejectedWebhookEvent({
      orderId,
      transactionStatus,
      transactionId,
      statusCode,
      rawPayload: rawRecord,
    }).catch((err) =>
      console.error("[webhook/midtrans] Gagal mencatat event REJECTED", err),
    );
    return NextResponse.json(
      { error: "Signature tidak valid." },
      { status: 401 },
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
      console.warn("[webhook/midtrans] Order tidak ditemukan", { orderId });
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
    console.error("[webhook/midtrans] Gagal memproses webhook", {
      orderId,
      error,
    });
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses notifikasi." },
      { status: 500 },
    );
  }
}
