import "server-only";
import { NextResponse } from "next/server";
import { submitAiFeedback } from "@/features/ai-assistant/services/log-kb-gap";
import { isAllowedRequestOrigin } from "@/lib/security/origin";
import {
  buildRateLimitExceededHeaders,
  checkAiFeedbackRateLimit,
  extractClientIp,
  type RateLimitResult,
} from "@/lib/utils/rate-limit";
import { aiFeedbackRequestSchema } from "@/lib/validations/ai-chat";

export interface AiFeedbackRouteDeps {
  checkRateLimit?: (ip: string) => RateLimitResult | Promise<RateLimitResult>;
  submitFeedback?: typeof submitAiFeedback;
}

export async function handleAiFeedbackRequest(
  request: Request,
  deps: AiFeedbackRouteDeps = {},
): Promise<NextResponse> {
  if (!isAllowedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Origin permintaan tidak diizinkan." },
      { status: 403 },
    );
  }

  const ip = extractClientIp(request.headers);
  const limit = await (
    deps.checkRateLimit ?? ((addr) => checkAiFeedbackRateLimit(addr))
  )(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak feedback dikirim. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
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

  const parsed = aiFeedbackRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data feedback tidak valid." },
      { status: 400 },
    );
  }

  const submitFn = deps.submitFeedback ?? submitAiFeedback;
  const result = await submitFn(parsed.data);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message },
      { status: result.statusCode },
    );
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
