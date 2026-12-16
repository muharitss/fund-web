import { afterEach, describe, expect, it, vi } from "vitest";
import { checkAiChatRateLimit } from "@/features/ai-assistant/services/ai-rate-limit";
import {
  extractClientIp,
  MemoryRateLimitStore,
} from "@/lib/utils/rate-limit";
import { UpstashRedisRateLimitStore } from "@/lib/utils/rate-limit-redis";

describe("rate-limit & AI rate limit", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("resets MemoryRateLimitStore after window expires", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T00:00:00Z"));
    const store = new MemoryRateLimitStore();

    expect(store.increment("k1", 10_000, 2).allowed).toBe(true);
    expect(store.increment("k1", 10_000, 2).allowed).toBe(true);
    const blocked = store.increment("k1", 10_000, 2);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(10);

    vi.advanceTimersByTime(10_001);
    expect(store.increment("k1", 10_000, 2).allowed).toBe(true);

    store.reset("k1");
    expect(store.increment("k1", 10_000, 2).remaining).toBe(1);
  });

  it("enforces guest (10/10m) and user (30/10m) limits and optional daily global cap", async () => {
    const store = new MemoryRateLimitStore();
    const logs: unknown[] = [];

    for (let i = 0; i < 10; i++) {
      expect(
        (
          await checkAiChatRateLimit({
            ip: "203.0.113.1",
            store,
            logger: (e) => logs.push(e),
          })
        ).allowed,
      ).toBe(true);
    }

    const guestBlocked = await checkAiChatRateLimit({
      ip: "203.0.113.1",
      store,
      logger: (e) => logs.push(e),
    });
    expect(guestBlocked.allowed).toBe(false);
    expect(guestBlocked.scope).toBe("guest");
    expect(logs.length).toBe(1);

    for (let i = 0; i < 30; i++) {
      expect(
        (
          await checkAiChatRateLimit({
            ip: "203.0.113.1",
            userId: "user_1",
            store,
            logger: () => {},
          })
        ).allowed,
      ).toBe(true);
    }

    const userBlocked = await checkAiChatRateLimit({
      ip: "203.0.113.1",
      userId: "user_1",
      store,
      logger: () => {},
    });
    expect(userBlocked.allowed).toBe(false);
    expect(userBlocked.scope).toBe("user");

    const globalStore = new MemoryRateLimitStore();
    expect(
      (
        await checkAiChatRateLimit({
          ip: "1.1.1.1",
          store: globalStore,
          env: { RATE_LIMIT_AI_DAILY_GLOBAL_MAX: "2" },
          logger: () => {},
        })
      ).allowed,
    ).toBe(true);
    expect(
      (
        await checkAiChatRateLimit({
          ip: "2.2.2.2",
          store: globalStore,
          env: { RATE_LIMIT_AI_DAILY_GLOBAL_MAX: "2" },
          logger: () => {},
        })
      ).allowed,
    ).toBe(true);
    const globalBlocked = await checkAiChatRateLimit({
      ip: "3.3.3.3",
      store: globalStore,
      env: { RATE_LIMIT_AI_DAILY_GLOBAL_MAX: "2" },
      logger: () => {},
    });
    expect(globalBlocked.allowed).toBe(false);
    expect(globalBlocked.scope).toBe("global_daily");
  });

  it("ignores spoofable proxy headers in production unless TRUST_PROXY_HEADERS or VERCEL is enabled", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TRUST_PROXY_HEADERS", "false");
    vi.stubEnv("VERCEL", "");

    const spoofHeaders = new Headers({
      "x-vercel-forwarded-for": "198.51.100.10",
      "cf-connecting-ip": "203.0.113.5",
      "x-forwarded-for": "198.51.100.77",
      "x-real-ip": "198.51.100.77",
    });
    expect(extractClientIp(spoofHeaders)).toBe("unknown");

    expect(extractClientIp(spoofHeaders, { isVercel: true })).toBe(
      "198.51.100.10",
    );

    const multiHopHeaders = new Headers({
      "x-vercel-forwarded-for": "198.51.100.99",
      "x-forwarded-for": "203.0.113.1, 198.51.100.77",
    });
    expect(extractClientIp(multiHopHeaders, { trustProxyHeaders: true })).toBe(
      "198.51.100.77",
    );
    expect(extractClientIp(spoofHeaders, { trustProxyHeaders: true })).toBe(
      "203.0.113.5",
    );
  });

  it("prunes expired entries, bounds capacity, and preserves active lockouts over single-hit probes", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T00:00:00Z"));
    const store = new MemoryRateLimitStore(3);

    store.increment("a", 5_000, 5);
    store.increment("b", 5_000, 5);
    vi.advanceTimersByTime(6_000);
    store.increment("c", 60_000, 5);
    store.increment("d", 60_000, 5);
    expect(store.size).toBe(2);

    store.increment("e", 60_000, 5);
    store.increment("f", 60_000, 5);
    expect(store.size).toBeLessThanOrEqual(3);

    const lockoutStore = new MemoryRateLimitStore(3);
    lockoutStore.increment("lockout:admin", 60_000, 2);
    lockoutStore.increment("lockout:admin", 60_000, 2);
    lockoutStore.increment("lockout:admin", 60_000, 2);
    lockoutStore.increment("probe:1", 60_000, 5);
    lockoutStore.increment("probe:2", 60_000, 5);
    lockoutStore.increment("probe:3", 60_000, 5);
    expect(lockoutStore.increment("lockout:admin", 60_000, 2).allowed).toBe(
      false,
    );
  });

  it("supports UpstashRedisRateLimitStore pipeline and falls back to memory store on failure", async () => {
    const fallback = new MemoryRateLimitStore();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ result: 1 }, { result: -1 }]), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ result: 1 }]), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ result: 1 }]), { status: 200 }),
      )
      .mockRejectedValueOnce(new Error("redis unreachable"));

    const redisStore = new UpstashRedisRateLimitStore({
      url: "https://redis.example.test",
      token: "secret-token",
      fallback,
      fetchFn: fetchMock,
    });

    const first = await redisStore.increment("login:ip:email", 60_000, 5);
    expect(first).toEqual({
      allowed: true,
      remaining: 4,
      retryAfterSeconds: 60,
    });

    await redisStore.reset("login:ip:email");
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fallbackRes = await redisStore.increment("login:ip:email", 60_000, 5);
    expect(fallbackRes.allowed).toBe(true);
    expect(fallback.size).toBe(1);
    warnSpy.mockRestore();
  });

  it("supports MemoryRateLimitStore.peek and UpstashRedisRateLimitStore.peek without incrementing", async () => {
    const memory = new MemoryRateLimitStore();
    expect(memory.peek("login-ip:1.2.3.4", 60_000, 2)).toEqual({
      allowed: true,
      remaining: 2,
      retryAfterSeconds: 0,
    });
    memory.increment("login-ip:1.2.3.4", 60_000, 2);
    expect(memory.peek("login-ip:1.2.3.4", 60_000, 2).allowed).toBe(true);
    memory.increment("login-ip:1.2.3.4", 60_000, 2);
    expect(memory.peek("login-ip:1.2.3.4", 60_000, 2)).toMatchObject({
      allowed: false,
      remaining: 0,
    });

    const fallback = new MemoryRateLimitStore();
    fallback.increment("login-ip:9.9.9.9", 60_000, 1);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ result: "2" }, { result: 30_000 }]), {
          status: 200,
        }),
      )
      .mockRejectedValueOnce(new Error("redis unreachable"));

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const redisStore = new UpstashRedisRateLimitStore({
      url: "https://redis.example.test",
      token: "secret-token",
      fallback,
      fetchFn: fetchMock,
    });

    const peekOk = await redisStore.peek("login-ip:1.2.3.4", 60_000, 2);
    expect(peekOk).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 30,
    });

    const peekFallback = await redisStore.peek("login-ip:9.9.9.9", 60_000, 1);
    expect(peekFallback.allowed).toBe(false);
    warnSpy.mockRestore();
  });
});
