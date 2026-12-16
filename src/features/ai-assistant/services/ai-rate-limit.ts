import "server-only";
import {
  getDefaultRateLimitStore,
  type AnyRateLimitStore,
  type RateLimitResult,
} from "@/lib/utils/rate-limit";

export const DEFAULT_AI_GUEST_MAX = 10;
export const DEFAULT_AI_USER_MAX = 30;
export const DEFAULT_AI_WINDOW_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface AiRateLimitLogEntry {
  scope: "guest" | "user" | "global_daily";
  subjectType: "ip" | "user" | "global";
  retryAfterSeconds: number;
}

export interface CheckAiRateLimitParams {
  ip: string;
  userId?: string | null;
  store?: AnyRateLimitStore;
  env?: Record<string, string | undefined>;
  now?: Date;
  logger?: (entry: AiRateLimitLogEntry) => void;
}

export interface AiRateLimitCheckResult extends RateLimitResult {
  scope: "guest" | "user" | "global_daily";
}

function readPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function readOptionalPositiveInt(value: string | undefined): number | null {
  if (!value?.trim()) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function defaultLogger(entry: AiRateLimitLogEntry): void {
  console.warn("[ai/rate-limit]", JSON.stringify(entry));
}

export async function checkAiChatRateLimit({
  ip,
  userId,
  store = getDefaultRateLimitStore(),
  env = process.env,
  now = new Date(),
  logger = defaultLogger,
}: CheckAiRateLimitParams): Promise<AiRateLimitCheckResult> {
  const windowMs = readPositiveInt(
    env.RATE_LIMIT_AI_WINDOW_MS,
    DEFAULT_AI_WINDOW_MS,
  );
  const dailyGlobalMax = readOptionalPositiveInt(
    env.RATE_LIMIT_AI_DAILY_GLOBAL_MAX,
  );

  const isUser = Boolean(userId?.trim());
  const scope: "guest" | "user" = isUser ? "user" : "guest";
  const max = isUser
    ? readPositiveInt(env.RATE_LIMIT_AI_USER_MAX, DEFAULT_AI_USER_MAX)
    : readPositiveInt(env.RATE_LIMIT_AI_GUEST_MAX, DEFAULT_AI_GUEST_MAX);
  const subjectKey = isUser
    ? `ai:user:${userId!.trim()}`
    : `ai:guest:${ip.trim() || "unknown"}`;

  const subjectResult = await store.increment(subjectKey, windowMs, max);
  if (!subjectResult.allowed) {
    logger({
      scope,
      subjectType: isUser ? "user" : "ip",
      retryAfterSeconds: subjectResult.retryAfterSeconds,
    });
    return { ...subjectResult, scope };
  }

  if (dailyGlobalMax !== null) {
    const dayKey = now.toISOString().slice(0, 10);
    const globalResult = await store.increment(
      `ai:global:${dayKey}`,
      DAY_MS,
      dailyGlobalMax,
    );
    if (!globalResult.allowed) {
      logger({
        scope: "global_daily",
        subjectType: "global",
        retryAfterSeconds: globalResult.retryAfterSeconds,
      });
      return { ...globalResult, scope: "global_daily" };
    }
  }

  return { ...subjectResult, scope };
}
