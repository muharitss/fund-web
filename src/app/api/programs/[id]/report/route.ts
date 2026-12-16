import { NextResponse, type NextRequest } from "next/server";
import { submitProgramReport } from "@/features/programs/services/program-abuse-report";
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

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Body permintaan tidak valid." },
      { status: 400 },
    );
  }

  const result = await submitProgramReport(
    {
      programId: id,
      reason: body.reason,
      details: body.details,
      reporterEmail: body.reporterEmail,
    },
    { userId: user?.id ?? null, clientIp: ip },
  );

  if (!result.ok) {
    const headers =
      result.statusCode === 429 && result.retryAfterSeconds
        ? buildRateLimitExceededHeaders(result.retryAfterSeconds)
        : undefined;
    return NextResponse.json(
      { error: result.message, fieldErrors: result.fieldErrors },
      { status: result.statusCode, headers },
    );
  }

  return NextResponse.json({ ok: true, reportId: result.reportId }, { status: 201 });
}
