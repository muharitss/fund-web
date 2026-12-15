import type {
  AsyncRateLimitStore,
  RateLimitResult,
  RateLimitStore,
} from "./rate-limit";

export interface UpstashRedisRateLimitStoreOptions {
  url: string;
  token: string;
  fallback: RateLimitStore;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

interface UpstashPipelineItem {
  result?: unknown;
  error?: string;
}

const DEFAULT_TIMEOUT_MS = 2000;

/**
 * Adapter rate limiter terdistribusi berbasis Upstash Redis REST API.
 * Fallback ke store in-memory lokal bila Redis gagal/timeout agar auth tetap tersedia.
 */
export class UpstashRedisRateLimitStore implements AsyncRateLimitStore {
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly fallback: RateLimitStore;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: UpstashRedisRateLimitStoreOptions) {
    this.baseUrl = options.url.replace(/\/+$/, "");
    this.token = options.token;
    this.fallback = options.fallback;
    this.fetchFn = options.fetchFn ?? fetch;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  private async runPipeline(
    commands: Array<Array<string | number>>,
  ): Promise<UpstashPipelineItem[]> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchFn(`${this.baseUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(commands),
        signal: controller.signal,
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const payload: unknown = await response.json();
      if (!Array.isArray(payload) || payload.length !== commands.length) {
        throw new Error("Respons pipeline Upstash tidak valid");
      }

      for (const item of payload) {
        if (
          typeof item !== "object" ||
          item === null ||
          ("error" in item && typeof item.error === "string" && item.error)
        ) {
          throw new Error("Perintah pipeline Redis mengembalikan error");
        }
      }

      return payload as UpstashPipelineItem[];
    } finally {
      clearTimeout(timer);
    }
  }

  async increment(
    key: string,
    windowMs: number,
    max: number,
  ): Promise<RateLimitResult> {
    try {
      const results = await this.runPipeline([
        ["INCR", key],
        ["PTTL", key],
      ]);

      const count = Number(results[0]?.result);
      const pttl = Number(results[1]?.result);
      if (!Number.isFinite(count) || !Number.isFinite(pttl)) {
        throw new Error("Nilai INCR/PTTL tidak valid");
      }

      let effectiveTtlMs = pttl;
      if (count === 1 || pttl < 0) {
        await this.runPipeline([["PEXPIRE", key, windowMs]]);
        effectiveTtlMs = windowMs;
      }

      const retryAfterSeconds = Math.max(
        1,
        Math.ceil(effectiveTtlMs / 1000),
      );

      return {
        allowed: count <= max,
        remaining: Math.max(0, max - count),
        retryAfterSeconds,
      };
    } catch (error) {
      console.warn(
        "[rate-limit/redis] Gagal mengakses Redis saat increment, memakai fallback lokal:",
        error instanceof Error ? error.message : "unknown error",
      );
      return this.fallback.increment(key, windowMs, max);
    }
  }

  async reset(key: string): Promise<void> {
    try {
      await this.runPipeline([["DEL", key]]);
    } catch (error) {
      console.warn(
        "[rate-limit/redis] Gagal mengakses Redis saat reset, memakai fallback lokal:",
        error instanceof Error ? error.message : "unknown error",
      );
      this.fallback.reset(key);
    }
  }
}
