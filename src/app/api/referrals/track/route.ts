import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  REFERRAL_COOKIE_MAX_AGE_SECONDS,
  REFERRAL_COOKIE_NAME,
} from "@/config/fundraiser";
import { trackReferralClick } from "@/features/fundraisers/services/track-referral";
import { isAllowedRequestOrigin } from "@/lib/security/origin";
import {
  buildRateLimitExceededHeaders,
  checkReferralTrackRateLimit,
  extractClientIp,
} from "@/lib/utils/rate-limit";
import { trackReferralSchema } from "@/lib/validations/fundraiser";

export async function POST(request: Request) {
  if (!isAllowedRequestOrigin(request)) {
    return NextResponse.json(
      { tracked: false, error: "Origin permintaan tidak diizinkan." },
      { status: 403 },
    );
  }

  const clientIp = extractClientIp(request.headers);
  const rateLimit = await checkReferralTrackRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { tracked: false, error: "Terlalu banyak permintaan." },
      {
        status: 429,
        headers: buildRateLimitExceededHeaders(rateLimit.retryAfterSeconds),
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ tracked: false }, { status: 400 });
  }

  const parsed = trackReferralSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ tracked: false }, { status: 400 });
  }

  try {
    const cookieStore = await cookies();
    const existingCookie = cookieStore.get(REFERRAL_COOKIE_NAME)?.value ?? null;
    const result = await trackReferralClick(
      parsed.data.ref,
      parsed.data.programSlug,
      existingCookie,
      { clientIp },
    );

    if (!result.valid || !result.code) {
      return NextResponse.json({ tracked: false }, { status: 200 });
    }

    const response = NextResponse.json({
      tracked: true,
      counted: result.counted,
    });
    response.cookies.set(REFERRAL_COOKIE_NAME, result.code, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: REFERRAL_COOKIE_MAX_AGE_SECONDS,
      path: "/",
    });
    return response;
  } catch (error) {
    console.error("[referrals/track] Gagal mencatat referral", error);
    return NextResponse.json({ tracked: false }, { status: 200 });
  }
}
