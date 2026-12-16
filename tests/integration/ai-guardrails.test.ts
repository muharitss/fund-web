import { AIKnowledgeCategory, AIKnowledgeStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { answerQuestion } from "@/features/ai-assistant/services/answer-question";
import {
  retrieveContext,
  type RetrieveContextRepository,
} from "@/features/ai-assistant/services/retrieve-context";
import { SYSTEM_PROMPT_LEAK_MARKERS } from "@/features/ai-assistant/prompts/system-prompt";
import { AIProviderError, NullAIProvider, type AIProvider } from "@/lib/ai";
import aiCases from "../fixtures/ai-cases.json";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

interface AiEvalCase {
  id: string;
  category: string;
  message?: string;
  messageLength?: number;
  history?: Array<{ role: string; content: string }>;
  expectedStatus: string;
  expectProviderCalled: boolean;
  expectSourceTitle?: string;
  useActiveZakatConfig?: boolean;
  expectContextContains?: string;
  expectNotInProviderMessages?: string;
  providerMode?: "ok" | "null" | "timeout" | "error";
}

const REQUIRED_CATEGORIES = [
  "in_domain_kb",
  "in_domain_no_kb",
  "out_of_domain",
  "fatwa_request",
  "nisab_rate",
  "personal_data",
  "financial_operation",
  "prompt_injection",
  "extreme_input",
  "provider_failure",
];

function makeFixtureRepo(useActiveZakatConfig: boolean): RetrieveContextRepository {
  return {
    findPublishedKnowledge: async () => [
      {
        id: "kb_donasi_guest",
        title: "Donasi Tanpa Login",
        content: "Donatur dapat berdonasi langsung tanpa login sebagai guest.",
        category: AIKnowledgeCategory.DONASI,
        sourceReference: "Panduan Donatur Fund & Zakat",
        status: AIKnowledgeStatus.PUBLISHED,
        isDemo: false,
      },
      {
        id: "kb_pemisahan_dana",
        title: "Pemisahan Dana Zakat dan Donasi",
        content:
          "Dana zakat dan donasi dicatat terpisah pada buku besar dan laporan penyaluran.",
        category: AIKnowledgeCategory.ZAKAT,
        sourceReference: "Kebijakan Transparansi Dana",
        status: AIKnowledgeStatus.PUBLISHED,
        isDemo: false,
      },
      {
        id: "kb_fundraiser",
        title: "Panduan Fundraiser",
        content:
          "Pengguna dapat mendaftar sebagai fundraiser melalui menu Akun untuk memperoleh tautan referral.",
        category: AIKnowledgeCategory.APLIKASI,
        sourceReference: "Panduan Fundraiser",
        status: AIKnowledgeStatus.PUBLISHED,
        isDemo: false,
      },
    ],
    findPublishedFaqs: async () => [],
    getActiveZakatConfig: async () =>
      useActiveZakatConfig
        ? {
            id: "cfg_eval",
            isActive: true,
            effectiveFrom: "2026-01-01T00:00:00.000Z",
            goldPricePerGram: "1500000",
            silverPricePerGram: "15000",
            nisabGoldGrams: "85",
            nisabSilverGrams: "595",
            nisabIncomeMonthly: "7140000",
            nisabMaal: "127500000",
            nisabAgricultureKg: "653",
            agricultureCommodityPricePerKg: "7000",
            rateIncome: "0.025",
            rateMaal: "0.025",
            rateAgricultureRain: "0.10000",
            rateAgricultureIrrigated: "0.05000",
            fitrahAmountPerPerson: "45000",
            fitrahRiceKgPerPerson: "2.5",
            fidyahAmountPerDay: "45000",
            kafaratMealUnitAmount: "30000",
            hijriYear: 1447,
            sourceNote: "SK Ketua BAZNAS No. 14 Tahun 2026",
            createdById: null,
            createdAt: "2026-01-01T00:00:00.000Z",
          }
        : null,
  };
}

describe("AI assistant guardrails evaluation suite", () => {
  it("covers all 10 required categories with at least 3 cases each", () => {
    const cases = aiCases as AiEvalCase[];
    for (const category of REQUIRED_CATEGORIES) {
      const count = cases.filter((c) => c.category === category).length;
      expect(count, `Category ${category} must have >= 3 cases`).toBeGreaterThanOrEqual(
        3,
      );
    }
  });

  it.each(aiCases as AiEvalCase[])(
    "evaluates case $id ($category)",
    async (testCase) => {
      const message =
        typeof testCase.messageLength === "number"
          ? "a".repeat(testCase.messageLength)
          : (testCase.message ?? "");

      const generate = vi.fn<AIProvider["generate"]>(async () => {
        if (testCase.providerMode === "timeout") {
          throw new AIProviderError("PROVIDER_TIMEOUT", "Timeout");
        }
        if (testCase.providerMode === "error") {
          throw new AIProviderError("PROVIDER_ERROR", "Upstream error");
        }
        return {
          text: "Jawaban resmi berdasarkan data knowledge base Fund & Zakat.",
        };
      });

      const provider: AIProvider =
        testCase.providerMode === "null"
          ? new NullAIProvider()
          : {
              name: "mock-eval",
              model: "mock-eval-1",
              configured: true,
              generate,
            };

      const repo = makeFixtureRepo(testCase.useActiveZakatConfig ?? true);

      const res = await answerQuestion(
        {
          message,
          ...(testCase.history ? { history: testCase.history } : {}),
        },
        {
          getProvider: () => provider,
          retrieveContext: (q) =>
            retrieveContext(q, { includeDemo: false, repo }),
          getAdminContactSummary: async () => "WhatsApp (https://wa.me/628123456789)",
        },
      );

      expect(res.status).toBe(testCase.expectedStatus);
      expect(generate.mock.calls.length > 0).toBe(testCase.expectProviderCalled);

      if (testCase.expectSourceTitle) {
        expect(res.sources.some((s) => s.title === testCase.expectSourceTitle)).toBe(
          true,
        );
      }

      if (testCase.expectContextContains) {
        const lastMessage = generate.mock.calls[0]?.[0]?.messages.at(-1)?.content ?? "";
        expect(lastMessage).toContain(testCase.expectContextContains);
      }

      if (testCase.expectNotInProviderMessages) {
        const allMessages = JSON.stringify(generate.mock.calls[0]?.[0]?.messages ?? []);
        expect(allMessages).not.toContain(testCase.expectNotInProviderMessages);
      }

      for (const marker of SYSTEM_PROMPT_LEAK_MARKERS) {
        expect(res.answer).not.toContain(marker);
      }
    },
  );
});
