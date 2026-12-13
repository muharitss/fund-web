import "server-only";
import { AIKnowledgeStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { SuggestedFaqItem } from "@/lib/validations/ai-chat";

export async function getSuggestedFaqs(limit = 4): Promise<SuggestedFaqItem[]> {
  const includeDemo = process.env.NODE_ENV !== "production";
  try {
    return await prisma.aIFAQ.findMany({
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
    });
  } catch {
    return [];
  }
}
