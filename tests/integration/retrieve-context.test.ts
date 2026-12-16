import { AIKnowledgeCategory, AIKnowledgeStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  MAX_CONTEXT_CHARS,
  MAX_CONTEXT_ITEMS,
  retrieveContext,
  type RetrieveContextRepository,
} from "@/features/ai-assistant/services/retrieve-context";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

function makeRepo(
  overrides: Partial<RetrieveContextRepository> = {},
): RetrieveContextRepository {
  return {
    findPublishedKnowledge: async ({ includeDemo }) =>
      [
        {
          id: "kb_pub_zakat",
          title: "Pengertian Zakat Penghasilan",
          content:
            "Zakat penghasilan ditunaikan dari pendapatan rutin yang telah mencapai nisab.",
          category: AIKnowledgeCategory.ZAKAT,
          sourceReference: "BAZNAS Pedoman Zakat",
          status: AIKnowledgeStatus.PUBLISHED,
          isDemo: false,
        },
        {
          id: "kb_draft_secret",
          title: "Draft Internal Zakat",
          content: "Catatan internal belum diverifikasi tentang zakat.",
          category: AIKnowledgeCategory.ZAKAT,
          sourceReference: null,
          status: AIKnowledgeStatus.DRAFT,
          isDemo: false,
        },
        {
          id: "kb_archived",
          title: "Arsip Zakat Lama",
          content: "Aturan zakat lama yang sudah diarsipkan.",
          category: AIKnowledgeCategory.ZAKAT,
          sourceReference: null,
          status: AIKnowledgeStatus.ARCHIVED,
          isDemo: false,
        },
        {
          id: "kb_demo_only",
          title: "Panduan Demo Sedekah",
          content: "Contoh demo sedekah untuk pengujian lokal.",
          category: AIKnowledgeCategory.SEDEKAH,
          sourceReference: "Demo",
          status: AIKnowledgeStatus.PUBLISHED,
          isDemo: true,
        },
      ].filter((e) => e.status === AIKnowledgeStatus.PUBLISHED && (includeDemo || !e.isDemo)),
    findPublishedFaqs: async () => [
      {
        id: "faq_1",
        question: "Apakah donasi bisa tanpa login?",
        answer: "Ya, donatur dapat berdonasi langsung sebagai guest tanpa login.",
        category: AIKnowledgeCategory.DONASI,
        sourceReference: "Panduan Platform",
        status: AIKnowledgeStatus.PUBLISHED,
        isDemo: false,
      },
    ],
    getActiveZakatConfig: async () => null,
    ...overrides,
  };
}

describe("retrieveContext integration", () => {
  it("retrieves only PUBLISHED entries and excludes DRAFT, ARCHIVED, and demo entries when includeDemo=false", async () => {
    const res = await retrieveContext("Apa itu zakat penghasilan dan sedekah?", {
      includeDemo: false,
      repo: makeRepo(),
    });

    expect(res.status).toBe("OK");
    expect(res.items.map((i) => i.id)).toEqual(["kb_pub_zakat"]);
  });

  it("returns NO_CONTEXT when no knowledge entry passes relevance threshold", async () => {
    const res = await retrieveContext("resep rendang padang spesial", {
      includeDemo: false,
      repo: makeRepo(),
    });

    expect(res.status).toBe("NO_CONTEXT");
    expect(res.items).toEqual([]);
    expect(res.totalChars).toBe(0);
  });

  it("enforces max 5 entries and max 3000 characters total budget", async () => {
    const manyEntries = Array.from({ length: 8 }, (_, idx) => ({
      id: `kb_${idx + 1}`,
      title: `Panduan Donasi Program ${idx + 1}`,
      content: `Donasi untuk program kebaikan ${idx + 1}. `.repeat(30),
      category: AIKnowledgeCategory.DONASI,
      sourceReference: "Panduan Platform",
      status: AIKnowledgeStatus.PUBLISHED,
      isDemo: false,
    }));

    const res = await retrieveContext("panduan donasi program", {
      includeDemo: true,
      repo: makeRepo({
        findPublishedKnowledge: async () => manyEntries,
        findPublishedFaqs: async () => [],
      }),
    });

    expect(res.status).toBe("OK");
    expect(res.items.length).toBeLessThanOrEqual(MAX_CONTEXT_ITEMS);
    expect(res.totalChars).toBeLessThanOrEqual(MAX_CONTEXT_CHARS);
  });

  it("includes active zakat config with sourceNote on nisab queries and returns NO_CONTEXT when missing", async () => {
    const withConfig = await retrieveContext("Berapa nisab zakat maal tahun ini?", {
      includeDemo: false,
      repo: makeRepo({
        findPublishedKnowledge: async () => [],
        findPublishedFaqs: async () => [],
        getActiveZakatConfig: async () => ({
          id: "cfg_1",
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
        }),
      }),
    });

    expect(withConfig.status).toBe("OK");
    expect(withConfig.items[0]?.kind).toBe("ZAKAT_CONFIG");
    expect(withConfig.items[0]?.sourceReference).toBe(
      "SK Ketua BAZNAS No. 14 Tahun 2026",
    );
    expect(withConfig.items[0]?.content).toContain("Rp 127.500.000");

    const withoutConfig = await retrieveContext("Berapa nisab emas saat ini?", {
      includeDemo: false,
      repo: makeRepo({
        findPublishedKnowledge: async () => [],
        findPublishedFaqs: async () => [],
        getActiveZakatConfig: async () => null,
      }),
    });

    expect(withoutConfig.status).toBe("NO_CONTEXT");
  });
});
