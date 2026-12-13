import { AIKnowledgeCategory } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { handleAiChatRequest } from "@/features/ai-assistant/services/handle-chat-request";
import { answerQuestion } from "@/features/ai-assistant/services/answer-question";
import { checkAiChatRateLimit } from "@/features/ai-assistant/services/ai-rate-limit";
import { AIProviderError, type AIProvider } from "@/lib/ai";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null) }));

function makeRequest(body: unknown, ip = "198.51.100.10"): Request {
  return new Request("http://localhost:3000/api/ai/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-real-ip": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/ai/chat integration", () => {
  it("handles end-to-end chat with mock provider and strips raw HTML in output", async () => {
    const store = new MemoryRateLimitStore();
    const mockProvider: AIProvider = {
      name: "mock",
      model: "mock-1",
      configured: true,
      generate: async () => ({
        text: "<b>Sedekah</b> dapat dilakukan kapan saja tanpa batas minimal.",
      }),
    };

    const res = await handleAiChatRequest(
      makeRequest({ message: "Apa itu sedekah?" }),
      {
        getCurrentUser: async () => null,
        checkRateLimit: ({ ip, userId }) =>
          checkAiChatRateLimit({ ip, userId, store, logger: () => {} }),
        answerQuestion: (input) =>
          answerQuestion(input, {
            getProvider: () => mockProvider,
            retrieveContext: async () => ({
              status: "OK",
              totalChars: 80,
              items: [
                {
                  id: "kb_1",
                  kind: "KB",
                  title: "Sedekah",
                  content: "Sedekah adalah pemberian sukarela.",
                  category: AIKnowledgeCategory.SEDEKAH,
                  sourceReference: "Panduan Filantropi",
                  score: 5,
                },
              ],
            }),
          }),
      },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      answer: string;
      sources: Array<{ title: string }>;
      status: string;
    };
    expect(json.status).toBe("ANSWERED");
    expect(json.answer).toBe(
      "Sedekah dapat dilakukan kapan saja tanpa batas minimal.",
    );
    expect(json.answer).not.toContain("<b>");
    expect(json.sources[0]?.title).toBe("Sedekah");
  });

  it("rejects empty, invalid JSON, and over-500-char messages with 400", async () => {
    const invalidJson = await handleAiChatRequest(makeRequest("{bad json"));
    expect(invalidJson.status).toBe(400);

    const empty = await handleAiChatRequest(makeRequest({ message: "   " }));
    expect(empty.status).toBe(400);

    const tooLong = await handleAiChatRequest(
      makeRequest({ message: "a".repeat(501) }),
    );
    expect(tooLong.status).toBe(400);
  });

  it("returns friendly UNAVAILABLE response without leaking internal errors when provider fails", async () => {
    const store = new MemoryRateLimitStore();
    const res = await handleAiChatRequest(
      makeRequest({ message: "Bagaimana cara berdonasi?" }),
      {
        getCurrentUser: async () => null,
        checkRateLimit: ({ ip, userId }) =>
          checkAiChatRateLimit({ ip, userId, store, logger: () => {} }),
        answerQuestion: (input) =>
          answerQuestion(input, {
            getProvider: () => ({
              name: "mock",
              model: "mock-1",
              configured: true,
              generate: async () => {
                throw new AIProviderError(
                  "PROVIDER_ERROR",
                  "SECRET_INTERNAL_STACK",
                );
              },
            }),
            retrieveContext: async () => ({
              status: "OK",
              totalChars: 60,
              items: [
                {
                  id: "kb_don",
                  kind: "KB",
                  title: "Cara Donasi",
                  content: "Pilih program lalu isi formulir.",
                  category: AIKnowledgeCategory.DONASI,
                  sourceReference: "Panduan",
                  score: 5,
                },
              ],
            }),
          }),
      },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as { answer: string; status: string };
    expect(json.status).toBe("UNAVAILABLE");
    expect(json.answer).not.toContain("SECRET_INTERNAL_STACK");
  });
});
