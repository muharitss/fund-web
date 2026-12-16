import { NextResponse } from "next/server";
import {
  answerQuestion,
  type AnswerQuestionResult,
} from "@/features/ai-assistant/services/answer-question";
import {
  checkAiChatRateLimit,
  type AiRateLimitCheckResult,
} from "@/features/ai-assistant/services/ai-rate-limit";
import { recordAiChatLog } from "@/features/ai-assistant/services/log-kb-gap";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/guards";
import { isAllowedRequestOrigin } from "@/lib/security/origin";
import {
  buildRateLimitExceededHeaders,
  extractClientIp,
} from "@/lib/utils/rate-limit";
import {
  aiChatRequestSchema,
  type AiChatResponsePayload,
} from "@/lib/validations/ai-chat";

export interface AiChatRouteDeps {
  getCurrentUser?: () => Promise<CurrentUser | null>;
  checkRateLimit?: (params: {
    ip: string;
    userId: string | null;
  }) => AiRateLimitCheckResult | Promise<AiRateLimitCheckResult>;
  answerQuestion?: (input: unknown) => Promise<AnswerQuestionResult>;
  recordFeedbackLog?: typeof recordAiChatLog;
}

export async function handleAiChatRequest(
  request: Request,
  deps: AiChatRouteDeps = {},
): Promise<NextResponse> {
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

  const parsed = aiChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      { error: firstIssue?.message ?? "Permintaan tidak valid." },
      { status: 400 },
    );
  }

  try {
    const currentUser = await (deps.getCurrentUser ?? getCurrentUser)();
    const clientIp = extractClientIp(request.headers);

    const rateLimit = await (
      deps.checkRateLimit ??
      (({ ip, userId }) => checkAiChatRateLimit({ ip, userId }))
    )({
      ip: clientIp,
      userId: currentUser?.id ?? null,
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak permintaan, coba lagi dalam ${rateLimit.retryAfterSeconds} detik.`,
          retryAfterSeconds: rateLimit.retryAfterSeconds,
        },
        {
          status: 429,
          headers: buildRateLimitExceededHeaders(rateLimit.retryAfterSeconds),
        },
      );
    }

    const result = await (deps.answerQuestion ?? answerQuestion)(parsed.data);
    if (result.status === "INVALID_INPUT") {
      return NextResponse.json({ error: result.answer }, { status: 400 });
    }

    const { _meta, ...publicPayload }: AnswerQuestionResult = result;
    if (_meta) {
      const logFn = deps.recordFeedbackLog ?? recordAiChatLog;
      await logFn({
        messageId: _meta.messageId,
        query: _meta.query,
        topicCategory: _meta.topicCategory,
        kbHitCount: _meta.kbHitCount,
        wasOutOfScope: _meta.wasOutOfScope,
      }).catch(() => undefined);
    }

    const payload: AiChatResponsePayload = publicPayload;
    return NextResponse.json(payload, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Asisten sedang tidak tersedia. Silakan coba lagi nanti." },
      { status: 500 },
    );
  }
}
