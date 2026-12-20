import "server-only";
import { AIKnowledgeCategory, AIKnowledgeStatus } from "@prisma/client";
import {
  getActiveZakatConfig,
  type ActiveZakatConfig,
} from "@/features/zakat/services/get-active-config";
import { prisma } from "@/lib/db/prisma";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import {
  isZakatCalculationQuery,
  normalizeQuery,
  tokenizeQuery,
} from "./normalize-query";

export const MAX_CONTEXT_ITEMS = 5;
export const MAX_CONTEXT_CHARS = 3000;
export const MIN_RELEVANCE_SCORE = 2;

export interface KnowledgeEntryRecord {
  id: string;
  title: string;
  content: string;
  category: AIKnowledgeCategory;
  sourceReference: string | null;
  sourceUrl?: string | null;
  status: AIKnowledgeStatus;
  isDemo: boolean;
}

export interface FaqEntryRecord {
  id: string;
  question: string;
  answer: string;
  category: AIKnowledgeCategory;
  sourceReference: string | null;
  status: AIKnowledgeStatus;
  isDemo: boolean;
}

export interface RetrievedContextItem {
  id: string;
  kind: "KB" | "FAQ" | "ZAKAT_CONFIG";
  title: string;
  content: string;
  category: AIKnowledgeCategory | "ZAKAT_CONFIG";
  sourceReference: string | null;
  sourceUrl?: string | null;
  score: number;
}

export interface RetrieveContextResult {
  status: "OK" | "NO_CONTEXT";
  items: RetrievedContextItem[];
  totalChars: number;
}

export interface RetrieveContextRepository {
  findPublishedKnowledge(options: {
    includeDemo: boolean;
  }): Promise<KnowledgeEntryRecord[]>;
  findPublishedFaqs(options: { includeDemo: boolean }): Promise<FaqEntryRecord[]>;
  getActiveZakatConfig(): Promise<ActiveZakatConfig | null>;
}

const defaultRepo: RetrieveContextRepository = {
  findPublishedKnowledge: ({ includeDemo }) =>
    prisma.aIKnowledgeBase.findMany({
      where: {
        status: AIKnowledgeStatus.PUBLISHED,
        ...(includeDemo ? {} : { isDemo: false }),
      },
      select: {
        id: true,
        title: true,
        content: true,
        category: true,
        sourceReference: true,
        sourceUrl: true,
        status: true,
        isDemo: true,
      },
    }),
  findPublishedFaqs: ({ includeDemo }) =>
    prisma.aIFAQ.findMany({
      where: {
        status: AIKnowledgeStatus.PUBLISHED,
        ...(includeDemo ? {} : { isDemo: false }),
      },
      select: {
        id: true,
        question: true,
        answer: true,
        category: true,
        sourceReference: true,
        status: true,
        isDemo: true,
      },
    }),
  getActiveZakatConfig: () => getActiveZakatConfig(),
};

function scoreEntry(
  normalizedQuery: string,
  tokens: string[],
  title: string,
  content: string,
  category: AIKnowledgeCategory,
): number {
  const normTitle = normalizeQuery(title);
  const normContent = normalizeQuery(content);
  const normCategory = category.toLowerCase();

  let score = 0;

  if (normalizedQuery.length >= 4) {
    if (normTitle.includes(normalizedQuery)) score += 4;
    if (normContent.includes(normalizedQuery)) score += 3;
  }

  for (const token of tokens) {
    let tokenMatchedText = false;
    if (normTitle.includes(token)) {
      score += 3;
      tokenMatchedText = true;
    }
    if (normContent.includes(token)) {
      score += 1;
      tokenMatchedText = true;
    }
    if (tokenMatchedText && normCategory.includes(token)) {
      score += 2;
    }
  }

  return score;
}

function formatZakatConfigContent(config: ActiveZakatConfig): string {
  const incomePercent = (Number(config.rateIncome) * 100)
    .toFixed(2)
    .replace(/\.?0+$/, "");
  const maalPercent = (Number(config.rateMaal) * 100)
    .toFixed(2)
    .replace(/\.?0+$/, "");
  const riceText = config.fitrahRiceKgPerPerson
    ? ` atau ${config.fitrahRiceKgPerPerson} kg beras`
    : "";
  const hijriText = config.hijriYear ? ` (${config.hijriYear} H)` : "";

  const liveGoldSuffix = config.liveGoldPrice
    ? ` (${config.liveGoldPrice.materialType}, ${config.liveGoldPrice.sourceName} ${config.liveGoldPrice.recordedDate})`
    : "";

  return [
    `Konfigurasi zakat aktif${hijriText}, berlaku sejak ${formatDate(config.effectiveFrom, "long")}:`,
    `- Harga emas acuan: ${formatRupiah(config.goldPricePerGram)}/gram${liveGoldSuffix}`,
    `- Nisab emas: ${config.nisabGoldGrams} gram`,
    `- Nisab zakat penghasilan bulanan: ${formatRupiah(config.nisabIncomeMonthly)}`,
    `- Nisab zakat maal tahunan: ${formatRupiah(config.nisabMaal)}`,
    `- Tarif zakat penghasilan: ${incomePercent}%; tarif zakat maal: ${maalPercent}%`,
    `- Zakat fitrah per jiwa: ${formatRupiah(config.fitrahAmountPerPerson)}${riceText}`,
    `- Sumber: ${config.sourceNote}`,
  ].join("\n");
}

function itemCharSize(item: RetrievedContextItem): number {
  return (
    item.title.length +
    item.content.length +
    (item.sourceReference?.length ?? 0)
  );
}

function enforceContextBudget(
  candidates: RetrievedContextItem[],
  maxItems = MAX_CONTEXT_ITEMS,
  maxChars = MAX_CONTEXT_CHARS,
): RetrievedContextItem[] {
  const selected: RetrievedContextItem[] = [];
  let totalChars = 0;

  for (const item of candidates) {
    if (selected.length >= maxItems) break;

    const overhead = item.title.length + (item.sourceReference?.length ?? 0);
    const remaining = maxChars - totalChars;
    if (remaining <= overhead + 20) break;

    const size = itemCharSize(item);
    if (size <= remaining) {
      selected.push(item);
      totalChars += size;
      continue;
    }

    const allowedContentLen = Math.max(0, remaining - overhead - 3);
    if (allowedContentLen < 40) break;

    const truncated: RetrievedContextItem = {
      ...item,
      content: `${item.content.slice(0, allowedContentLen).trimEnd()}...`,
    };
    selected.push(truncated);
    totalChars += itemCharSize(truncated);
    break;
  }

  return selected;
}

export interface RetrieveContextOptions {
  includeDemo?: boolean;
  repo?: RetrieveContextRepository;
  maxItems?: number;
  maxChars?: number;
}

/**
 * shortcut: scoring kata kunci di aplikasi atas entri PUBLISHED untuk ukuran KB MVP;
 * tingkatkan ke PostgreSQL tsvector atau vector search saat entri KB melebihi ~1.000 item.
 */
export async function retrieveContext(
  query: string,
  options: RetrieveContextOptions = {},
): Promise<RetrieveContextResult> {
  const repo = options.repo ?? defaultRepo;
  const includeDemo =
    options.includeDemo ?? process.env.NODE_ENV !== "production";
  const maxItems = options.maxItems ?? MAX_CONTEXT_ITEMS;
  const maxChars = options.maxChars ?? MAX_CONTEXT_CHARS;

  const normalized = normalizeQuery(query);
  const tokens = tokenizeQuery(query);
  if (!normalized || tokens.length === 0) {
    return { status: "NO_CONTEXT", items: [], totalChars: 0 };
  }

  const needsZakatConfig = isZakatCalculationQuery(query);

  const [kbEntries, faqEntries, activeZakatConfig] = await Promise.all([
    repo.findPublishedKnowledge({ includeDemo }),
    repo.findPublishedFaqs({ includeDemo }),
    needsZakatConfig ? repo.getActiveZakatConfig() : Promise.resolve(null),
  ]);

  const candidates: RetrievedContextItem[] = [];

  for (const entry of kbEntries) {
    if (entry.status !== AIKnowledgeStatus.PUBLISHED) continue;
    if (!includeDemo && entry.isDemo) continue;

    const score = scoreEntry(
      normalized,
      tokens,
      entry.title,
      entry.content,
      entry.category,
    );
    if (score >= MIN_RELEVANCE_SCORE) {
      candidates.push({
        id: entry.id,
        kind: "KB",
        title: entry.title,
        content: entry.content,
        category: entry.category,
        sourceReference: entry.sourceReference,
        sourceUrl: entry.sourceUrl ?? null,
        score,
      });
    }
  }

  for (const faq of faqEntries) {
    if (faq.status !== AIKnowledgeStatus.PUBLISHED) continue;
    if (!includeDemo && faq.isDemo) continue;

    const score = scoreEntry(
      normalized,
      tokens,
      faq.question,
      faq.answer,
      faq.category,
    );
    if (score >= MIN_RELEVANCE_SCORE) {
      candidates.push({
        id: faq.id,
        kind: "FAQ",
        title: faq.question,
        content: faq.answer,
        category: faq.category,
        sourceReference: faq.sourceReference,
        score,
      });
    }
  }

  if (needsZakatConfig && activeZakatConfig) {
    candidates.push({
      id: `zakat-config:${activeZakatConfig.id}`,
      kind: "ZAKAT_CONFIG",
      title: "Konfigurasi Nisab & Tarif Zakat Aktif",
      content: formatZakatConfigContent(activeZakatConfig),
      category: "ZAKAT_CONFIG",
      sourceReference: activeZakatConfig.sourceNote,
      score: 100,
    });
  }

  candidates.sort((a, b) => b.score - a.score);

  const items = enforceContextBudget(candidates, maxItems, maxChars);
  if (items.length === 0) {
    return { status: "NO_CONTEXT", items: [], totalChars: 0 };
  }

  const totalChars = items.reduce((sum, item) => sum + itemCharSize(item), 0);
  return { status: "OK", items, totalChars };
}
