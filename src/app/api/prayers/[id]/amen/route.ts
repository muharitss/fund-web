import { randomBytes } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  hashVisitorToken,
  togglePrayerAmen,
  VISITOR_COOKIE_NAME,
} from "@/features/prayers/services/amen-prayer";
import { getCurrentUser } from "@/lib/auth/guards";
import {
  buildRateLimitExceededHeaders,
  extractClientIp,
} from "@/lib/utils/rate-limit";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const user = await getCurrentUser();
  const ip = extractClientIp(request.headers);

  let visitorToken = request.cookies.get(VISITOR_COOKIE_NAME)?.value?.trim();
  let createdVisitorToken: string | null = null;
  if (!user && !visitorToken) {
    visitorToken = randomBytes(16).toString("hex");
    createdVisitorToken = visitorToken;
  }

  const result = await togglePrayerAmen({
    prayerId: id,
    userId: user?.id ?? null,
    visitorHash: visitorToken ? hashVisitorToken(visitorToken) : null,
    clientIp: ip,
  });

  if (!result.ok) {
    const headers =
      result.statusCode === 429 && result.retryAfterSeconds
        ? buildRateLimitExceededHeaders(result.retryAfterSeconds)
        : undefined;
    return NextResponse.json(
      { error: result.message },
      { status: result.statusCode, headers },
    );
  }

  const response = NextResponse.json({
    amened: result.amened,
    amenCount: result.amenCount,
  });

  if (createdVisitorToken) {
    response.cookies.set(VISITOR_COOKIE_NAME, createdVisitorToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return response;
}
