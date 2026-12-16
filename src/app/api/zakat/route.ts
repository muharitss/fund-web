import { NextResponse } from "next/server";
import { createZakatTransaction } from "@/features/zakat/services/create-zakat-transaction";
import { getCurrentUser } from "@/lib/auth/guards";
import { isAllowedRequestOrigin } from "@/lib/security/origin";
import { buildRateLimitExceededHeaders, extractClientIp } from "@/lib/utils/rate-limit";

export async function POST(request: Request) {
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

  try {
    const currentUser = await getCurrentUser();
    const clientIp = extractClientIp(request.headers);
    const idempotencyKey = request.headers.get("idempotency-key");

    const result = await createZakatTransaction(body, {
      clientIp,
      sessionUserId: currentUser?.id ?? null,
      idempotencyKey,
    });

    if (!result.ok) {
      const headers =
        result.statusCode === 429 && result.retryAfterSeconds
          ? buildRateLimitExceededHeaders(result.retryAfterSeconds)
          : undefined;
      return NextResponse.json(
        {
          error: result.message,
          ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
        },
        { status: result.statusCode, headers },
      );
    }

    return NextResponse.json(
      {
        orderId: result.orderId,
        zakatTransactionId: result.zakatTransactionId,
        amount: result.amount,
        calculatedAmount: result.calculatedAmount,
      },
      { status: result.deduplicated ? 200 : 201 },
    );
  } catch (error) {
    console.error("[zakat] Gagal membuat transaksi zakat", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses transaksi zakat." },
      { status: 500 },
    );
  }
}
