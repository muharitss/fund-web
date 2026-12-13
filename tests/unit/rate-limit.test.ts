import { afterEach, describe, expect, it, vi } from "vitest";
import { checkAiChatRateLimit } from "@/features/ai-assistant/services/ai-rate-limit";
import {
  extractClientIp,
  MemoryRateLimitStore,
} from "@/lib/utils/rate-limit";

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

  it("enforces guest (10/10m) and user (30/10m) limits and optional daily global cap", () => {
    const store = new MemoryRateLimitStore();
    const logs: unknown[] = [];

    for (let i = 0; i < 10; i++) {
      expect(
        checkAiChatRateLimit({
          ip: "203.0.113.1",
          store,
          logger: (e) => logs.push(e),
        }).allowed,
      ).toBe(true);
    }

    const guestBlocked = checkAiChatRateLimit({
      ip: "203.0.113.1",
      store,
      logger: (e) => logs.push(e),
    });
    expect(guestBlocked.allowed).toBe(false);
    expect(guestBlocked.scope).toBe("guest");
    expect(logs.length).toBe(1);

    for (let i = 0; i < 30; i++) {
      expect(
        checkAiChatRateLimit({
          ip: "203.0.113.1",
          userId: "user_1",
          store,
          logger: () => {},
        }).allowed,
      ).toBe(true);
    }

    const userBlocked = checkAiChatRateLimit({
      ip: "203.0.113.1",
      userId: "user_1",
      store,
      logger: () => {},
    });
    expect(userBlocked.allowed).toBe(false);
    expect(userBlocked.scope).toBe("user");

    const globalStore = new MemoryRateLimitStore();
    expect(
      checkAiChatRateLimit({
        ip: "1.1.1.1",
        store: globalStore,
        env: { RATE_LIMIT_AI_DAILY_GLOBAL_MAX: "2" },
        logger: () => {},
      }).allowed,
    ).toBe(true);
    expect(
      checkAiChatRateLimit({
        ip: "2.2.2.2",
        store: globalStore,
        env: { RATE_LIMIT_AI_DAILY_GLOBAL_MAX: "2" },
        logger: () => {},
      }).allowed,
    ).toBe(true);
    const globalBlocked = checkAiChatRateLimit({
      ip: "3.3.3.3",
      store: globalStore,
      env: { RATE_LIMIT_AI_DAILY_GLOBAL_MAX: "2" },
      logger: () => {},
    });
    expect(globalBlocked.allowed).toBe(false);
    expect(globalBlocked.scope).toBe("global_daily");
  });

  it("ignores spoofable proxy headers in production unless TRUST_PROXY_HEADERS is enabled", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TRUST_PROXY_HEADERS", "false");

    const spoofHeaders = new Headers({
      "cf-connecting-ip": "203.0.113.5",
      "x-forwarded-for": "198.51.100.77",
      "x-real-ip": "198.51.100.77",
    });
    expect(extractClientIp(spoofHeaders)).toBe("unknown");

    const vercelHeaders = new Headers({
      "cf-connecting-ip": "203.0.113.5",
      "x-vercel-forwarded-for": "198.51.100.10",
      "x-forwarded-for": "198.51.100.77",
    });
    expect(extractClientIp(vercelHeaders)).toBe("198.51.100.10");
    expect(extractClientIp(spoofHeaders, { trustProxyHeaders: true })).toBe(
      "203.0.113.5",
    );
  });

  it("prunes expired entries and bounds MemoryRateLimitStore capacity", () => {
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
  });
});
