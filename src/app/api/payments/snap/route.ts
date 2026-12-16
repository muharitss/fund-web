import { NextResponse } from "next/server";
import { createSnapForOrder } from "@/features/payments/services/create-snap";
import { isAllowedRequestOrigin } from "@/lib/security/origin";
import {
  buildRateLimitExceededHeaders,
  checkSnapCreateRateLimit,
  extractClientIp,
} from "@/lib/utils/rate-limit";

export async function POST(request: Request) {
  if (!isAllowedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Origin permintaan tidak diizinkan." },
      { status: 403 },
    );
  }

  const limit = await checkSnapCreateRateLimit(extractClientIp(request.headers));
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan pembayaran. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      },
      {
        status: 429,
        headers: buildRateLimitExceededHeaders(limit.retryAfterSeconds),
      },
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
    const result = await createSnapForOrder(body);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.message },
        { status: result.statusCode },
      );
    }

    return NextResponse.json({ snapToken: result.snapToken }, { status: 200 });
  } catch (error) {
    console.error("[payments/snap] Gagal membuat token Snap", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyiapkan pembayaran." },
      { status: 500 },
    );
  }
}
