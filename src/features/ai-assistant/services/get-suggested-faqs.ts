import "server-only";
import { unstable_cache } from "next/cache";
import { AIKnowledgeStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { SuggestedFaqItem } from "@/lib/validations/ai-chat";

const getCachedSuggestedFaqs = unstable_cache(
  async (limit: number, includeDemo: boolean): Promise<SuggestedFaqItem[]> =>
    prisma.aIFAQ.findMany({
      where: {
        status: AIKnowledgeStatus.PUBLISHED,
        ...(includeDemo ? {} : { isDemo: false }),
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      take: limit,
      select: {
        id: true,
        question: true,
      },
    }),
  ["ai-suggested-faqs-v1"],
  { tags: ["ai-faqs"], revalidate: 300 },
);

export async function getSuggestedFaqs(limit = 4): Promise<SuggestedFaqItem[]> {
  const includeDemo = process.env.NODE_ENV !== "production";
  try {
    return await getCachedSuggestedFaqs(limit, includeDemo);
  } catch {
    return [];
  }
}
