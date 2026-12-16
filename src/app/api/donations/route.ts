import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { REFERRAL_COOKIE_NAME } from "@/config/fundraiser";
import { createDonation } from "@/features/donations/services/create-donation";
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
    const [currentUser, cookieStore] = await Promise.all([
      getCurrentUser(),
      cookies(),
    ]);
    const clientIp = extractClientIp(request.headers);
    const idempotencyKey = request.headers.get("idempotency-key");
    const referralCode = cookieStore.get(REFERRAL_COOKIE_NAME)?.value ?? null;

    const result = await createDonation(body, {
      clientIp,
      sessionUserId: currentUser?.id ?? null,
      idempotencyKey,
      referralCode,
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
        donationId: result.donationId,
      },
      { status: result.deduplicated ? 200 : 201 },
    );
  } catch (error) {
    console.error("[donations] Gagal membuat donasi", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses donasi." },
      { status: 500 },
    );
  }
}
