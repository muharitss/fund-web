import { AIKnowledgeCategory, AIKnowledgeStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { DEMO_AI_FAQS, DEMO_AI_KNOWLEDGE } from "../../prisma/seed/ai-knowledge";

describe("seed AI knowledge integration", () => {
  it("memiliki >= 15 entri, >= 10 PUBLISHED bertopik aplikasi, dan 0 entri keagamaan PUBLISHED tanpa sumber", () => {
    const total = DEMO_AI_KNOWLEDGE.length + DEMO_AI_FAQS.length;
    expect(total).toBeGreaterThanOrEqual(15);

    const publishedItems = [
      ...DEMO_AI_KNOWLEDGE.filter((k) => k.status === AIKnowledgeStatus.PUBLISHED),
      ...DEMO_AI_FAQS.filter((f) => f.status === AIKnowledgeStatus.PUBLISHED),
    ];
    expect(publishedItems.length).toBeGreaterThanOrEqual(10);

    const religiousCategories = new Set<AIKnowledgeCategory>([
      AIKnowledgeCategory.ZAKAT,
      AIKnowledgeCategory.SEDEKAH,
      AIKnowledgeCategory.WAKAF,
      AIKnowledgeCategory.QURAN,
    ]);

    for (const item of DEMO_AI_KNOWLEDGE) {
      expect(item.isDemo).toBe(true);
      if (
        item.status === AIKnowledgeStatus.PUBLISHED &&
        religiousCategories.has(item.category)
      ) {
        expect(item.sourceReference).toBeTruthy();
      }
    }

    for (const faq of DEMO_AI_FAQS) {
      expect(faq.isDemo).toBe(true);
      if (
        faq.status === AIKnowledgeStatus.PUBLISHED &&
        religiousCategories.has(faq.category)
      ) {
        expect(faq.sourceReference).toBeTruthy();
      }
    }
  });
});
