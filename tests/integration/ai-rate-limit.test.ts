import { Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { handleAiChatRequest } from "@/features/ai-assistant/services/handle-chat-request";
import { checkAiChatRateLimit } from "@/features/ai-assistant/services/ai-rate-limit";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null) }));

function makeChatRequest(ip = "203.0.113.9"): Request {
  return new Request("http://localhost:3000/api/ai/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-real-ip": ip,
    },
    body: JSON.stringify({ message: "Bagaimana cara bayar zakat?" }),
  });
}

describe("AI chat endpoint rate limit integration", () => {
  it("blocks guest after 10 messages with 429 + Retry-After and does not invoke answerQuestion/provider", async () => {
    const store = new MemoryRateLimitStore();
    const answerSpy = vi.fn(async () => ({
      answer: "ok",
      sources: [],
      status: "ANSWERED" as const,
    }));

    for (let i = 0; i < 10; i++) {
      const okRes = await handleAiChatRequest(makeChatRequest("198.51.100.2"), {
        getCurrentUser: async () => null,
        checkRateLimit: ({ ip, userId }) =>
          checkAiChatRateLimit({ ip, userId, store, logger: () => {} }),
        answerQuestion: answerSpy,
      });
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await handleAiChatRequest(
      makeChatRequest("198.51.100.2"),
      {
        getCurrentUser: async () => null,
        checkRateLimit: ({ ip, userId }) =>
          checkAiChatRateLimit({ ip, userId, store, logger: () => {} }),
        answerQuestion: answerSpy,
      },
    );

    expect(blockedRes.status).toBe(429);
    expect(Number(blockedRes.headers.get("Retry-After"))).toBeGreaterThan(0);
    const body = (await blockedRes.json()) as { error: string };
    expect(body.error).toContain("Terlalu banyak permintaan");
    expect(answerSpy).toHaveBeenCalledTimes(10);
  });

  it("allows authenticated user up to 30 messages per window before returning 429", async () => {
    const store = new MemoryRateLimitStore();
    const answerSpy = vi.fn(async () => ({
      answer: "ok",
      sources: [],
      status: "ANSWERED" as const,
    }));
    const user = { id: "user_abc", role: Role.USER, name: "Budi", email: "b@e.com" };

    for (let i = 0; i < 30; i++) {
      const okRes = await handleAiChatRequest(makeChatRequest("198.51.100.3"), {
        getCurrentUser: async () => user,
        checkRateLimit: ({ ip, userId }) =>
          checkAiChatRateLimit({ ip, userId, store, logger: () => {} }),
        answerQuestion: answerSpy,
      });
      expect(okRes.status).toBe(200);
    }

    const blocked = await handleAiChatRequest(makeChatRequest("198.51.100.3"), {
      getCurrentUser: async () => user,
      checkRateLimit: ({ ip, userId }) =>
        checkAiChatRateLimit({ ip, userId, store, logger: () => {} }),
      answerQuestion: answerSpy,
    });

    expect(blocked.status).toBe(429);
    expect(answerSpy).toHaveBeenCalledTimes(30);
  });
});
