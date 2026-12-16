import { AIKnowledgeCategory } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { handleAiFeedbackRequest } from "@/features/ai-assistant/services/handle-feedback-request";
import {
  getAiFeedbackAnalytics,
  signAiFeedbackToken,
  submitAiFeedback,
  type AiFeedbackLogRepository,
} from "@/features/ai-assistant/services/log-kb-gap";
import { MemoryRateLimitStore, checkAiFeedbackRateLimit } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

function makeInMemoryRepo(): {
  repo: AiFeedbackLogRepository;
  rows: Array<{
    id: string;
    messageId: string;
    topicCategory: AIKnowledgeCategory | null;
    kbHitCount: number;
    wasOutOfScope: boolean;
    isHelpful: boolean | null;
    sanitizedQuerySnippet: string | null;
    createdAt: Date;
  }>;
} {
  const rows: Array<{
    id: string;
    messageId: string;
    topicCategory: AIKnowledgeCategory | null;
    kbHitCount: number;
    wasOutOfScope: boolean;
    isHelpful: boolean | null;
    sanitizedQuerySnippet: string | null;
    createdAt: Date;
  }> = [];

  const repo: AiFeedbackLogRepository = {
    async upsertChatLog(input) {
      const existing = rows.find((r) => r.messageId === input.messageId);
      if (!existing) {
        rows.push({
          id: `log-${rows.length + 1}`,
          ...input,
          isHelpful: null,
          createdAt: new Date(),
        });
      }
    },
    async recordFeedback(input) {
      const existing = rows.find((r) => r.messageId === input.messageId);
      if (existing) {
        existing.isHelpful = input.isHelpful;
        if (input.sanitizedQuerySnippet) {
          existing.sanitizedQuerySnippet = input.sanitizedQuerySnippet;
        }
      } else {
        rows.push({
          id: `log-${rows.length + 1}`,
          ...input,
          createdAt: new Date(),
        });
      }
    },
    async findAllLogs() {
      return [...rows];
    },
  };

  return { repo, rows };
}

describe("AI feedback endpoint & KB gap analytics integration", () => {
  it("enforces rate limits and rejects forged feedback tokens with 403", async () => {
    const store = new MemoryRateLimitStore();

    const forged = await handleAiFeedbackRequest(
      new Request("http://localhost/api/ai/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.77" },
        body: JSON.stringify({
          messageId: "msg-1",
          feedbackToken: "forged.token",
          isHelpful: false,
        }),
      }),
      { checkRateLimit: (ip) => checkAiFeedbackRateLimit(ip, store) },
    );
    expect(forged.status).toBe(403);

    for (let i = 0; i < 19; i += 1) {
      const token = signAiFeedbackToken({
        messageId: `msg-${i}`,
        kbHitCount: 1,
        wasOutOfScope: false,
        topicCategory: AIKnowledgeCategory.ZAKAT,
        snippet: "Apa itu zakat?",
      });
      const res = await handleAiFeedbackRequest(
        new Request("http://localhost/api/ai/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.77" },
          body: JSON.stringify({
            messageId: `msg-${i}`,
            feedbackToken: token,
            isHelpful: true,
          }),
        }),
        {
          checkRateLimit: (ip) => checkAiFeedbackRateLimit(ip, store),
          submitFeedback: async () => ({ ok: true }),
        },
      );
      expect(res.status).toBe(200);
    }

    const limited = await handleAiFeedbackRequest(
      new Request("http://localhost/api/ai/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.77" },
        body: JSON.stringify({
          messageId: "msg-21",
          feedbackToken: "any.tok",
          isHelpful: true,
        }),
      }),
      { checkRateLimit: (ip) => checkAiFeedbackRateLimit(ip, store) },
    );
    expect(limited.status).toBe(429);
  });

  it("records helpfulness and redacted KB gaps and aggregates analytics accurately", async () => {
    const { repo, rows } = makeInMemoryRepo();

    const tokenHitHelpful = signAiFeedbackToken({
      messageId: "m-hit-ok",
      kbHitCount: 2,
      wasOutOfScope: false,
      topicCategory: AIKnowledgeCategory.ZAKAT,
      snippet: "Cara bayar zakat maal",
    });
    await submitAiFeedback(
      { messageId: "m-hit-ok", feedbackToken: tokenHitHelpful, isHelpful: true },
      { repo },
    );
    // Helpful + hit > 0 should not store snippet
    expect(rows[0]?.sanitizedQuerySnippet).toBeNull();

    const tokenGap = signAiFeedbackToken({
      messageId: "m-gap",
      kbHitCount: 0,
      wasOutOfScope: false,
      topicCategory: AIKnowledgeCategory.WAKAF,
      snippet: "Hubungi donatur@test.com 081234567890 untuk wakaf saham",
    });
    await submitAiFeedback(
      { messageId: "m-gap", feedbackToken: tokenGap, isHelpful: false },
      { repo },
    );

    const analytics = await getAiFeedbackAnalytics({ repo });
    expect(analytics.totalTrackedChats).toBe(2);
    expect(analytics.helpfulCount).toBe(1);
    expect(analytics.unhelpfulCount).toBe(1);
    expect(analytics.helpfulnessRatePct).toBe(50);
    expect(analytics.kbAnsweredRatePct).toBe(50);
    expect(analytics.topKbGaps).toHaveLength(1);
    expect(analytics.topKbGaps[0]?.snippet).not.toContain("donatur@test.com");
    expect(analytics.topKbGaps[0]?.snippet).not.toContain("081234567890");
    expect(analytics.topKbGaps[0]?.snippet).toContain("wakaf saham");
  });
});
