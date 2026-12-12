import { NextResponse } from "next/server";
import { z } from "zod";
import { isMidtransConfigured } from "@/config/env";
import { processPaymentEvent } from "@/features/payments/services/process-payment-event";
import { prisma } from "@/lib/db/prisma";
import { extractClientIp } from "@/lib/utils/rate-limit";

const devSimulateSchema = z
  .object({
    orderId: z.string().trim().min(1).max(64),
    outcome: z.enum(["PAID", "FAILED", "EXPIRED", "CANCELLED"]),
  })
  .strict();

const OUTCOME_TO_MIDTRANS: Record<
  z.infer<typeof devSimulateSchema>["outcome"],
  string
> = {
  PAID: "settlement",
  FAILED: "deny",
  EXPIRED: "expire",
  CANCELLED: "cancel",
};

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" || isMidtransConfigured()) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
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

  const parsed = devSimulateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parameter simulasi tidak valid." },
      { status: 400 },
    );
  }

  const donation = await prisma.donation.findUnique({
    where: { orderId: parsed.data.orderId },
    select: { orderId: true, amount: true },
  });
  const zakat = !donation
    ? await prisma.zakatTransaction.findUnique({
        where: { orderId: parsed.data.orderId },
        select: { orderId: true, amount: true },
      })
    : null;
  const order = donation ?? zakat;

  if (!order) {
    return NextResponse.json(
      { error: "Transaksi tidak ditemukan." },
      { status: 404 },
    );
  }

  const transactionStatus = OUTCOME_TO_MIDTRANS[parsed.data.outcome];
  const result = await processPaymentEvent({
    source: "RECONCILE",
    orderId: order.orderId,
    transactionStatus,
    statusCode: parsed.data.outcome === "PAID" ? "200" : "202",
    grossAmount: order.amount.toString(),
    currency: "IDR",
    paymentType: "mock_simulation",
    transactionId: `mock-${order.orderId}-${parsed.data.outcome.toLowerCase()}`,
    rawPayload: {
      simulated: true,
      order_id: order.orderId,
      transaction_status: transactionStatus,
    },
    ip: extractClientIp(request.headers),
  });

  return NextResponse.json(
    {
      orderId: order.orderId,
      outcome: result.outcome,
      status: result.status,
    },
    { status: 200 },
  );
}
