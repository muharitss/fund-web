import { afterEach, describe, expect, it, vi } from "vitest";
import { parseServerEnv } from "@/config/env";
import { handleAiChatRequest } from "@/features/ai-assistant/services/handle-chat-request";
import {
  buildRateLimitExceededHeaders,
  checkDonationCreateRateLimit,
  defaultRateLimitStore,
  getDefaultRateLimitStore,
  MemoryRateLimitStore,
} from "@/lib/utils/rate-limit";
import { UpstashRedisRateLimitStore } from "@/lib/utils/rate-limit-redis";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null) }));

import { POST as snapPost } from "@/app/api/payments/snap/route";
import { handleAiFeedbackRequest } from "@/features/ai-assistant/services/handle-feedback-request";

const validProdEnv: Record<string, string> = {
  NODE_ENV: "production",
  APP_ENV: "production",
  DATABASE_URL: "postgresql://user:pass@db.example.com:5432/fund_zakat?sslmode=require",
  AUTH_SECRET: "a-very-strong-production-secret-at-least-32-chars",
  AUTH_TRUST_HOST: "true",
  APP_URL: "https://fundzakat.example.org",
  NEXT_PUBLIC_APP_URL: "https://fundzakat.example.org",
  MIDTRANS_SERVER_KEY: "Mid-server-example-live-key",
  MIDTRANS_IS_PRODUCTION: "true",
  NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: "Mid-client-example-live-key",
  CLOUDINARY_CLOUD_NAME: "lembaga-prod",
  CLOUDINARY_API_KEY: "1234567890",
  CLOUDINARY_API_SECRET: "cloudinary-secret-example",
  CRON_SECRET: "cron-secret-example-value",
};

describe("Redis distributed rate limiter, fail-safe fallback, and 429 headers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("selects MemoryRateLimitStore when Upstash env is unset and UpstashRedisRateLimitStore when set", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    expect(getDefaultRateLimitStore()).toBe(defaultRateLimitStore);

    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis-a.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token-a");
    const storeA = getDefaultRateLimitStore();
    expect(storeA).toBeInstanceOf(UpstashRedisRateLimitStore);

    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis-b.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token-b");
    const storeB = getDefaultRateLimitStore();
    expect(storeB).toBeInstanceOf(UpstashRedisRateLimitStore);
    expect(storeB).not.toBe(storeA);
  });

  it("prefixes keys, enforces window & max limit, and supports reset via Upstash pipeline", async () => {
    const fallback = new MemoryRateLimitStore();
    const calls: Array<{ url: string; commands: unknown }> = [];
    let count = 0;

    const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
      const commands = JSON.parse(String(init?.body ?? "[]")) as Array<
        Array<string | number>
      >;
      calls.push({ url: String(url), commands });

      if (commands[0]?.[0] === "INCR") {
        count += 1;
        return new Response(
          JSON.stringify([{ result: count }, { result: count === 1 ? -1 : 45_000 }]),
          { status: 200 },
        );
      }
      if (commands[0]?.[0] === "DEL") {
        count = 0;
        return new Response(JSON.stringify([{ result: 1 }]), { status: 200 });
      }
      return new Response(JSON.stringify([{ result: 1 }]), { status: 200 });
    });

    const store = new UpstashRedisRateLimitStore({
      url: "https://redis.example.test/",
      token: "secret",
      fallback,
      fetchFn: fetchMock,
      keyPrefix: "fz:",
    });

    const r1 = await checkDonationCreateRateLimit("203.0.113.10", store);
    expect(r1).toEqual({ allowed: true, remaining: 9, retryAfterSeconds: 600 });
    expect(calls[0]?.commands).toEqual([
      ["INCR", "fz:donation:203.0.113.10"],
      ["PTTL", "fz:donation:203.0.113.10"],
    ]);
    expect(calls[1]?.commands).toEqual([
      ["PEXPIRE", "fz:donation:203.0.113.10", 600_000],
    ]);

    count = 10;
    const blocked = await checkDonationCreateRateLimit("203.0.113.10", store);
    expect(blocked).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 45,
    });

    await store.reset("donation:203.0.113.10");
    expect(calls.at(-1)?.commands).toEqual([["DEL", "fz:donation:203.0.113.10"]]);
  });

  it("fails safely to local MemoryRateLimitStore on HTTP 500, pipeline error, and timeout", async () => {
    const warnings: string[] = [];
    const fallback = new MemoryRateLimitStore();

    const httpErrorStore = new UpstashRedisRateLimitStore({
      url: "https://redis.example.test",
      token: "secret",
      fallback,
      fetchFn: async () => new Response("err", { status: 500 }),
      logger: (msg) => warnings.push(msg),
    });
    const res1 = await httpErrorStore.increment("k-http", 10_000, 2);
    expect(res1.allowed).toBe(true);
    expect(res1.remaining).toBe(1);

    const pipelineErrorStore = new UpstashRedisRateLimitStore({
      url: "https://redis.example.test",
      token: "secret",
      fallback,
      fetchFn: async () =>
        new Response(JSON.stringify([{ error: "WRONGTYPE" }, { result: -1 }]), {
          status: 200,
        }),
      logger: (msg) => warnings.push(msg),
    });
    const res2 = await pipelineErrorStore.increment("k-http", 10_000, 2);
    expect(res2.allowed).toBe(true);
    expect(res2.remaining).toBe(0);

    const timeoutStore = new UpstashRedisRateLimitStore({
      url: "https://redis.example.test",
      token: "secret",
      fallback,
      timeoutMs: 5,
      fetchFn: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new Error("aborted")),
          );
        }),
      logger: (msg) => warnings.push(msg),
    });
    const res3 = await timeoutStore.increment("k-http", 10_000, 2);
    expect(res3.allowed).toBe(false);
    expect(warnings.length).toBe(3);
  });

  it("validates Redis env configuration in production", () => {
    expect(() =>
      parseServerEnv({
        ...validProdEnv,
        UPSTASH_REDIS_REST_URL: "https://redis.upstash.io",
      }),
    ).toThrow(/harus diisi bersamaan/);

    expect(() =>
      parseServerEnv({
        ...validProdEnv,
        UPSTASH_REDIS_REST_URL: "http://redis.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "tok",
      }),
    ).toThrow(/https:\/\//);

    expect(() =>
      parseServerEnv({
        ...validProdEnv,
        RATE_LIMIT_REQUIRE_REDIS: "true",
      }),
    ).toThrow(/RATE_LIMIT_REQUIRE_REDIS=true/);

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fallbackAllowed = parseServerEnv(validProdEnv);
    expect(fallbackAllowed.RATE_LIMIT_REQUIRE_REDIS).toBe(false);
    expect(warnSpy).toHaveBeenCalledOnce();

    const fullRedis = parseServerEnv({
      ...validProdEnv,
      UPSTASH_REDIS_REST_URL: "https://redis.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "tok",
      RATE_LIMIT_REQUIRE_REDIS: "true",
    });
    expect(fullRedis.RATE_LIMIT_REQUIRE_REDIS).toBe(true);
  });

  it("returns standard Retry-After and X-RateLimit-Remaining headers on 429 responses", async () => {
    expect(buildRateLimitExceededHeaders(12.2)).toEqual({
      "Retry-After": "13",
      "X-RateLimit-Remaining": "0",
    });

    const aiFeedbackRes = await handleAiFeedbackRequest(
      new Request("http://localhost:3000/api/ai/feedback", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          host: "localhost:3000",
        },
        body: "{}",
      }),
      {
        checkRateLimit: () => ({
          allowed: false,
          remaining: 0,
          retryAfterSeconds: 42,
        }),
      },
    );
    expect(aiFeedbackRes.status).toBe(429);
    expect(aiFeedbackRes.headers.get("Retry-After")).toBe("42");
    expect(aiFeedbackRes.headers.get("X-RateLimit-Remaining")).toBe("0");

    const aiChatRes = await handleAiChatRequest(
      new Request("http://localhost:3000/api/ai/chat", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          host: "localhost:3000",
        },
        body: JSON.stringify({ message: "Apa itu zakat maal?" }),
      }),
      {
        getCurrentUser: async () => null,
        checkRateLimit: async () => ({
          allowed: false,
          remaining: 0,
          retryAfterSeconds: 19,
          scope: "guest",
        }),
      },
    );
    expect(aiChatRes.status).toBe(429);
    expect(aiChatRes.headers.get("Retry-After")).toBe("19");
    expect(aiChatRes.headers.get("X-RateLimit-Remaining")).toBe("0");

    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    const ip = "198.51.100.77";
    for (let i = 0; i < 20; i++) {
      await snapPost(
        new Request("http://localhost:3000/api/payments/snap", {
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            host: "localhost:3000",
            "x-real-ip": ip,
          },
          body: "bad",
        }),
      );
    }
    const snap429 = await snapPost(
      new Request("http://localhost:3000/api/payments/snap", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          host: "localhost:3000",
          "x-real-ip": ip,
        },
        body: "bad",
      }),
    );
    expect(snap429.status).toBe(429);
    expect(Number(snap429.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(snap429.headers.get("X-RateLimit-Remaining")).toBe("0");
  });
});
