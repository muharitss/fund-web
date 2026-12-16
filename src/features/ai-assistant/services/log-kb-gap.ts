import "server-only";
import { AIKnowledgeCategory } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  signPayloadToken,
  verifyPayloadToken,
} from "@/lib/security/signed-token";
import type { RetrievedContextItem } from "./retrieve-context";

const AI_FEEDBACK_TOKEN_PURPOSE = "ai-chat-feedback";
const AI_FEEDBACK_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
export const MAX_SANITIZED_SNIPPET_LEN = 160;

export interface AiFeedbackTokenPayload {
  messageId: string;
  kbHitCount: number;
  wasOutOfScope: boolean;
  topicCategory: AIKnowledgeCategory | null;
  snippet: string | null;
  exp: number;
}

/** Redaksi PII (email, nomor telepon/WA, nomor rekening/identitas panjang) dan batasi panjang maks 160 karakter. */
export function redactPiiSnippet(
  raw: string,
  maxLength = MAX_SANITIZED_SNIPPET_LEN,
): string {
  const cleaned = raw
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[EMAIL]")
    .replace(/(?:\+?62|0)\s*8[\d\s\-().]{6,15}\d/g, "[TELEPON]")
    .replace(/\b\d[\d\s\-]{7,19}\d\b/g, "[NOMOR]")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`;
}

export function inferTopicCategory(
  query: string,
  items: RetrievedContextItem[],
): AIKnowledgeCategory | null {
  for (const item of items) {
    if (item.category === "ZAKAT_CONFIG") return AIKnowledgeCategory.ZAKAT;
    return item.category;
  }

  const lower = query.toLowerCase();
  if (/\b(zakat|nisab|haul|fitrah|maal|fidyah|kafarat)\b/.test(lower)) {
    return AIKnowledgeCategory.ZAKAT;
  }
  if (/\b(sedekah|infaq|infak)\b/.test(lower)) return AIKnowledgeCategory.SEDEKAH;
  if (/\bwakaf\b/.test(lower)) return AIKnowledgeCategory.WAKAF;
  if (/\b(quran|al-quran|alquran|tahfidz)\b/.test(lower)) {
    return AIKnowledgeCategory.QURAN;
  }
  if (/\b(bayar|midtrans|qris|snap|transfer|status)\b/.test(lower)) {
    return AIKnowledgeCategory.PEMBAYARAN;
  }
  if (/\b(donasi|program|galang dana)\b/.test(lower)) {
    return AIKnowledgeCategory.DONASI;
  }
  if (/\b(lembaga|yayasan|organizer|penyaluran|laporan)\b/.test(lower)) {
    return AIKnowledgeCategory.LEMBAGA;
  }
  if (/\b(akun|login|daftar|aplikasi|platform)\b/.test(lower)) {
    return AIKnowledgeCategory.APLIKASI;
  }
  return AIKnowledgeCategory.LAINNYA;
}

export function signAiFeedbackToken(input: {
  messageId: string;
  kbHitCount: number;
  wasOutOfScope: boolean;
  topicCategory: AIKnowledgeCategory | null;
  snippet: string | null;
  nowMs?: number;
}): string {
  return signPayloadToken<AiFeedbackTokenPayload>(AI_FEEDBACK_TOKEN_PURPOSE, {
    messageId: input.messageId,
    kbHitCount: input.kbHitCount,
    wasOutOfScope: input.wasOutOfScope,
    topicCategory: input.topicCategory,
    snippet: input.snippet,
    exp: (input.nowMs ?? Date.now()) + AI_FEEDBACK_TOKEN_TTL_MS,
  });
}

export function verifyAiFeedbackToken(
  token: string,
  nowMs: number = Date.now(),
): AiFeedbackTokenPayload | null {
  return verifyPayloadToken<AiFeedbackTokenPayload>(
    AI_FEEDBACK_TOKEN_PURPOSE,
    token,
    nowMs,
  );
}

export interface AiFeedbackLogRepository {
  upsertChatLog(input: {
    messageId: string;
    topicCategory: AIKnowledgeCategory | null;
    kbHitCount: number;
    wasOutOfScope: boolean;
    sanitizedQuerySnippet: string | null;
  }): Promise<void>;
  recordFeedback(input: {
    messageId: string;
    topicCategory: AIKnowledgeCategory | null;
    kbHitCount: number;
    wasOutOfScope: boolean;
    isHelpful: boolean;
    sanitizedQuerySnippet: string | null;
  }): Promise<void>;
  findAllLogs(limit: number): Promise<
    Array<{
      id: string;
      messageId: string;
      topicCategory: AIKnowledgeCategory | null;
      kbHitCount: number;
      wasOutOfScope: boolean;
      isHelpful: boolean | null;
      sanitizedQuerySnippet: string | null;
      createdAt: Date;
    }>
  >;
}

const prismaRepo: AiFeedbackLogRepository = {
  async upsertChatLog(input) {
    await prisma.aIChatFeedbackLog.upsert({
      where: { messageId: input.messageId },
      update: {},
      create: {
        messageId: input.messageId,
        topicCategory: input.topicCategory,
        kbHitCount: input.kbHitCount,
        wasOutOfScope: input.wasOutOfScope,
        sanitizedQuerySnippet: input.sanitizedQuerySnippet,
      },
    });
  },
  async recordFeedback(input) {
    await prisma.aIChatFeedbackLog.upsert({
      where: { messageId: input.messageId },
      update: {
        isHelpful: input.isHelpful,
        ...(input.sanitizedQuerySnippet
          ? { sanitizedQuerySnippet: input.sanitizedQuerySnippet }
          : {}),
      },
      create: {
        messageId: input.messageId,
        topicCategory: input.topicCategory,
        kbHitCount: input.kbHitCount,
        wasOutOfScope: input.wasOutOfScope,
        isHelpful: input.isHelpful,
        sanitizedQuerySnippet: input.sanitizedQuerySnippet,
      },
    });
  },
  async findAllLogs(limit) {
    return prisma.aIChatFeedbackLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },
};

export async function recordAiChatLog(
  input: {
    messageId: string;
    query: string;
    topicCategory: AIKnowledgeCategory | null;
    kbHitCount: number;
    wasOutOfScope: boolean;
  },
  deps: { repo?: AiFeedbackLogRepository } = {},
): Promise<void> {
  const repo = deps.repo ?? prismaRepo;
  const sanitizedQuerySnippet =
    input.kbHitCount === 0 ? redactPiiSnippet(input.query) : null;

  await repo.upsertChatLog({
    messageId: input.messageId,
    topicCategory: input.topicCategory,
    kbHitCount: input.kbHitCount,
    wasOutOfScope: input.wasOutOfScope,
    sanitizedQuerySnippet,
  });
}

export async function submitAiFeedback(
  input: {
    messageId: string;
    feedbackToken: string;
    isHelpful: boolean;
  },
  deps: { repo?: AiFeedbackLogRepository; nowMs?: number } = {},
): Promise<{ ok: true } | { ok: false; statusCode: 403; message: string }> {
  const verified = verifyAiFeedbackToken(input.feedbackToken, deps.nowMs);
  if (!verified || verified.messageId !== input.messageId) {
    return {
      ok: false,
      statusCode: 403,
      message: "Token feedback tidak valid atau telah kedaluwarsa.",
    };
  }

  const shouldKeepSnippet = verified.kbHitCount === 0 || !input.isHelpful;
  const sanitizedQuerySnippet =
    shouldKeepSnippet && verified.snippet
      ? redactPiiSnippet(verified.snippet)
      : null;

  const repo = deps.repo ?? prismaRepo;
  await repo.recordFeedback({
    messageId: verified.messageId,
    topicCategory: verified.topicCategory,
    kbHitCount: verified.kbHitCount,
    wasOutOfScope: verified.wasOutOfScope,
    isHelpful: input.isHelpful,
    sanitizedQuerySnippet,
  });

  return { ok: true };
}

export interface AiFeedbackAnalyticsSummary {
  totalTrackedChats: number;
  totalFeedbacks: number;
  helpfulCount: number;
  unhelpfulCount: number;
  helpfulnessRatePct: number | null;
  kbAnsweredRatePct: number | null;
  topKbGaps: Array<{
    snippet: string;
    topicCategory: AIKnowledgeCategory | null;
    count: number;
    unhelpfulCount: number;
    lastSeenAt: Date;
  }>;
}

export async function getAiFeedbackAnalytics(
  deps: { repo?: AiFeedbackLogRepository } = {},
): Promise<AiFeedbackAnalyticsSummary> {
  const repo = deps.repo ?? prismaRepo;
  const logs = await repo.findAllLogs(500);

  let totalTrackedChats = 0;
  let kbAnsweredCount = 0;
  let helpfulCount = 0;
  let unhelpfulCount = 0;

  const gapGroups = new Map<
    string,
    {
      snippet: string;
      topicCategory: AIKnowledgeCategory | null;
      count: number;
      unhelpfulCount: number;
      lastSeenAt: Date;
    }
  >();

  for (const log of logs) {
    totalTrackedChats += 1;
    if (log.kbHitCount > 0 && !log.wasOutOfScope) {
      kbAnsweredCount += 1;
    }
    if (log.isHelpful === true) helpfulCount += 1;
    if (log.isHelpful === false) unhelpfulCount += 1;

    const isGap =
      (log.kbHitCount === 0 && !log.wasOutOfScope) || log.isHelpful === false;
    if (isGap && log.sanitizedQuerySnippet) {
      const key = `${log.topicCategory ?? "LAINNYA"}::${log.sanitizedQuerySnippet.toLowerCase()}`;
      const existing = gapGroups.get(key);
      if (existing) {
        existing.count += 1;
        if (log.isHelpful === false) existing.unhelpfulCount += 1;
        if (log.createdAt > existing.lastSeenAt) {
          existing.lastSeenAt = log.createdAt;
        }
      } else {
        gapGroups.set(key, {
          snippet: log.sanitizedQuerySnippet,
          topicCategory: log.topicCategory,
          count: 1,
          unhelpfulCount: log.isHelpful === false ? 1 : 0,
          lastSeenAt: log.createdAt,
        });
      }
    }
  }

  const totalFeedbacks = helpfulCount + unhelpfulCount;
  const helpfulnessRatePct =
    totalFeedbacks > 0
      ? Math.round((helpfulCount / totalFeedbacks) * 1000) / 10
      : null;
  const inScopeChats = logs.filter((l) => !l.wasOutOfScope).length;
  const kbAnsweredRatePct =
    inScopeChats > 0
      ? Math.round((kbAnsweredCount / inScopeChats) * 1000) / 10
      : null;

  const topKbGaps = Array.from(gapGroups.values())
    .sort((a, b) => b.count - a.count || b.lastSeenAt.getTime() - a.lastSeenAt.getTime())
    .slice(0, 15);

  return {
    totalTrackedChats,
    totalFeedbacks,
    helpfulCount,
    unhelpfulCount,
    helpfulnessRatePct,
    kbAnsweredRatePct,
    topKbGaps,
  };
}
