import { NextResponse } from "next/server";
import { renderProgramOgCardResponse } from "@/features/fundraisers/services/og-program-card-renderer";
import {
  buildRateLimitExceededHeaders,
  checkOgProgramCardRateLimit,
  extractClientIp,
} from "@/lib/utils/rate-limit";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const clientIp = extractClientIp(request.headers);
  const rateLimit = await checkOgProgramCardRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan poster, coba lagi nanti." },
      {
        status: 429,
        headers: buildRateLimitExceededHeaders(rateLimit.retryAfterSeconds),
      },
    );
  }

  const { slug } = await context.params;
  return renderProgramOgCardResponse(request.url, slug);
}
