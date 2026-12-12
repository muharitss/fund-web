import "server-only";
import { AIKnowledgeCategory, AIKnowledgeStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function listKnowledgeAdminData(params: {
  q?: string;
  category?: AIKnowledgeCategory;
  status?: AIKnowledgeStatus;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));

  const kbWhere: Prisma.AIKnowledgeBaseWhereInput = {};
  const faqWhere: Prisma.AIFAQWhereInput = {};

  if (params.category) {
    kbWhere.category = params.category;
    faqWhere.category = params.category;
  }
  if (params.status) {
    kbWhere.status = params.status;
    faqWhere.status = params.status;
  }
  if (params.q?.trim()) {
    const q = params.q.trim();
    kbWhere.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { content: { contains: q, mode: "insensitive" } },
    ];
    faqWhere.OR = [
      { question: { contains: q, mode: "insensitive" } },
      { answer: { contains: q, mode: "insensitive" } },
    ];
  }

  const [kbTotal, kbItems, faqs] = await Promise.all([
    prisma.aIKnowledgeBase.count({ where: kbWhere }),
    prisma.aIKnowledgeBase.findMany({
      where: kbWhere,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.aIFAQ.findMany({
      where: faqWhere,
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
      take: 50,
    }),
  ]);

  return {
    kbItems,
    kbTotal,
    page,
    totalPages: Math.max(1, Math.ceil(kbTotal / pageSize)),
    faqs,
  };
}

export async function getKnowledgeEntryById(id: string) {
  return prisma.aIKnowledgeBase.findUnique({ where: { id } });
}
