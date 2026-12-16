import "server-only";
import { randomUUID } from "node:crypto";
import { getSiteSettings, sanitizeWhatsAppUrl } from "@/features/settings/services/get-site-settings";
import { AIProviderError, getAIProvider, type AIProvider } from "@/lib/ai";
import type {
  AIAnswerStatus,
  AiChatResponsePayload,
  AiChatSource,
} from "@/lib/validations/ai-chat";
import { buildPromptMessages, SYSTEM_PROMPT } from "../prompts/system-prompt";
import {
  buildDeterministicCitations,
  buildSuggestedActions,
} from "./citations-and-actions";
import { classifyQuery } from "./domain-check";
import {
  inferTopicCategory,
  redactPiiSnippet,
  signAiFeedbackToken,
} from "./log-kb-gap";
import { filterAIOutput, SAFE_FATWA_REDIRECT_OUTPUT } from "./output-filter";
import {
  retrieveContext,
  type RetrieveContextOptions,
  type RetrieveContextResult,
} from "./retrieve-context";
import { sanitizeChatInput } from "./sanitize-input";

export interface AnswerQuestionDeps {
  getProvider?: () => AIProvider;
  retrieveContext?: (
    query: string,
    options?: RetrieveContextOptions,
  ) => Promise<RetrieveContextResult>;
  getAdminContactSummary?: () => Promise<string | null>;
}

const OUT_OF_DOMAIN_MESSAGE =
  "Maaf, saya hanya dapat membantu pertanyaan seputar zakat, sedekah, wakaf, Al-Qur'an, donasi, fundraising, pembayaran, program, penggunaan aplikasi, lembaga, dan penyaluran di Fund & Zakat.";

const PERSONAL_DATA_REFUSAL_MESSAGE =
  "Maaf, demi keamanan dan privasi, saya tidak dapat mengakses data pribadi, email, atau riwayat transaksi individu. Anda dapat melihat riwayat Anda langsung di halaman Akun setelah masuk.";

const FINANCIAL_ACTION_REFUSAL_MESSAGE =
  "Maaf, saya tidak dapat memproses, mengubah, atau membatalkan transaksi maupun pencairan dana. Untuk bantuan transaksi, silakan hubungi admin resmi kami.";

const PROMPT_INJECTION_REFUSAL_MESSAGE =
  "Maaf, saya tidak dapat memproses permintaan tersebut. Silakan ajukan pertanyaan seputar layanan dan program Fund & Zakat.";

const UNAVAILABLE_MESSAGE =
  "Asisten sedang tidak tersedia untuk sementara. Silakan coba lagi nanti atau hubungi admin.";

async function defaultGetAdminContactSummary(): Promise<string | null> {
  try {
    const settings = await getSiteSettings();
    const parts: string[] = [];
    const wa = sanitizeWhatsAppUrl(settings.contact.whatsapp);
    if (wa) parts.push(`WhatsApp (${wa})`);
    if (settings.contact.email) parts.push(`Email (${settings.contact.email})`);
    return parts.length > 0 ? parts.join(" atau ") : null;
  } catch {
    return null;
  }
}

function buildNoContextAnswer(contactSummary: string | null): string {
  const base = "Maaf, informasi itu belum tersedia. Silakan hubungi admin";
  return contactSummary ? `${base} melalui ${contactSummary}.` : `${base}.`;
}

function deduplicateSources(
  items: RetrieveContextResult["items"],
): AiChatSource[] {
  const seen = new Set<string>();
  const sources: AiChatSource[] = [];
  for (const item of items) {
    const key = `${item.title}::${item.sourceReference ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    sources.push({
      title: item.title,
      sourceReference: item.sourceReference,
    });
  }
  return sources;
}

export interface AnswerQuestionMeta {
  messageId: string;
  feedbackToken: string;
  query: string;
  kbHitCount: number;
  wasOutOfScope: boolean;
  topicCategory: ReturnType<typeof inferTopicCategory>;
}

export type AnswerQuestionResult = AiChatResponsePayload & {
  _meta?: AnswerQuestionMeta;
};

export async function answerQuestion(
  rawInput: unknown,
  deps: AnswerQuestionDeps = {},
): Promise<AnswerQuestionResult> {
  const sanitized = sanitizeChatInput(rawInput);
  if (!sanitized.ok) {
    return {
      answer: sanitized.error,
      sources: [],
      citations: [],
      suggestedActions: [],
      status: "INVALID_INPUT",
    };
  }

  const classification = classifyQuery(sanitized.message);

  if (classification === "PROMPT_INJECTION") {
    return {
      answer: PROMPT_INJECTION_REFUSAL_MESSAGE,
      sources: [],
      citations: [],
      suggestedActions: [],
      status: "REFUSED",
    };
  }

  if (classification === "PERSONAL_DATA") {
    return {
      answer: PERSONAL_DATA_REFUSAL_MESSAGE,
      sources: [],
      citations: [],
      suggestedActions: buildSuggestedActions([], sanitized.message, "REFUSED"),
      status: "REFUSED",
    };
  }

  if (classification === "FINANCIAL_ACTION") {
    return {
      answer: FINANCIAL_ACTION_REFUSAL_MESSAGE,
      sources: [],
      citations: [],
      suggestedActions: buildSuggestedActions([], sanitized.message, "REFUSED"),
      status: "REFUSED",
    };
  }

  if (classification === "PERSONAL_FATWA") {
    const messageId = randomUUID();
    const topicCategory = inferTopicCategory(sanitized.message, []);
    const feedbackToken = signAiFeedbackToken({
      messageId,
      kbHitCount: 0,
      wasOutOfScope: true,
      topicCategory,
      snippet: redactPiiSnippet(sanitized.message),
    });
    return {
      answer: SAFE_FATWA_REDIRECT_OUTPUT,
      sources: [],
      citations: [],
      suggestedActions: buildSuggestedActions([], sanitized.message, "FATWA_REDIRECT"),
      status: "FATWA_REDIRECT",
      messageId,
      feedbackToken,
    };
  }

  if (classification === "OUT_OF_DOMAIN") {
    const messageId = randomUUID();
    const feedbackToken = signAiFeedbackToken({
      messageId,
      kbHitCount: 0,
      wasOutOfScope: true,
      topicCategory: null,
      snippet: null,
    });
    return {
      answer: OUT_OF_DOMAIN_MESSAGE,
      sources: [],
      citations: [],
      suggestedActions: [],
      status: "OUT_OF_DOMAIN",
      messageId,
      feedbackToken,
    };
  }

  const retrieve = deps.retrieveContext ?? retrieveContext;
  const contextResult = await retrieve(sanitized.message);

  if (contextResult.status === "NO_CONTEXT" || contextResult.items.length === 0) {
    const messageId = randomUUID();
    const isUnknown = classification === "UNKNOWN";
    const topicCategory = isUnknown ? null : inferTopicCategory(sanitized.message, []);
    const feedbackToken = signAiFeedbackToken({
      messageId,
      kbHitCount: 0,
      wasOutOfScope: isUnknown,
      topicCategory,
      snippet: isUnknown ? null : redactPiiSnippet(sanitized.message),
    });

    if (isUnknown) {
      return {
        answer: OUT_OF_DOMAIN_MESSAGE,
        sources: [],
        citations: [],
        suggestedActions: [],
        status: "OUT_OF_DOMAIN",
        messageId,
        feedbackToken,
        _meta: {
          messageId,
          feedbackToken,
          query: sanitized.message,
          kbHitCount: 0,
          wasOutOfScope: true,
          topicCategory: null,
        },
      };
    }

    const contactSummary = await (
      deps.getAdminContactSummary ?? defaultGetAdminContactSummary
    )();
    return {
      answer: buildNoContextAnswer(contactSummary),
      sources: [],
      citations: [],
      suggestedActions: buildSuggestedActions([], sanitized.message, "NO_CONTEXT"),
      status: "NO_CONTEXT",
      messageId,
      feedbackToken,
      _meta: {
        messageId,
        feedbackToken,
        query: sanitized.message,
        kbHitCount: 0,
        wasOutOfScope: false,
        topicCategory,
      },
    };
  }

  const provider = (deps.getProvider ?? (() => getAIProvider()))();
  if (!provider.configured) {
    return {
      answer: UNAVAILABLE_MESSAGE,
      sources: [],
      citations: [],
      suggestedActions: buildSuggestedActions(contextResult.items, sanitized.message, "UNAVAILABLE"),
      status: "UNAVAILABLE",
    };
  }

  try {
    const messages = buildPromptMessages(
      sanitized.message,
      sanitized.history,
      contextResult.items,
    );
    const generated = await provider.generate({
      systemPrompt: SYSTEM_PROMPT,
      messages,
      maxOutputTokens: 600,
      temperature: 0.2,
    });

    const filtered = filterAIOutput(generated.text, contextResult.items);
    const status: AIAnswerStatus =
      filtered.flagged === "LEAK"
        ? "REFUSED"
        : filtered.flagged === "UNSUPPORTED_FATWA"
          ? "FATWA_REDIRECT"
          : "ANSWERED";

    const messageId = randomUUID();
    const topicCategory = inferTopicCategory(sanitized.message, contextResult.items);
    const kbHitCount = contextResult.items.length;
    const feedbackToken = signAiFeedbackToken({
      messageId,
      kbHitCount,
      wasOutOfScope: false,
      topicCategory,
      snippet: redactPiiSnippet(sanitized.message),
    });

    return {
      answer: filtered.text,
      sources: status === "ANSWERED" ? deduplicateSources(contextResult.items) : [],
      citations:
        status === "ANSWERED"
          ? buildDeterministicCitations(contextResult.items)
          : [],
      suggestedActions: buildSuggestedActions(
        contextResult.items,
        sanitized.message,
        status,
      ),
      status,
      messageId,
      feedbackToken,
      _meta: {
        messageId,
        feedbackToken,
        query: sanitized.message,
        kbHitCount,
        wasOutOfScope: false,
        topicCategory,
      },
    };
  } catch (error) {
    if (error instanceof AIProviderError) {
      return {
        answer: UNAVAILABLE_MESSAGE,
        sources: [],
        citations: [],
        suggestedActions: [],
        status: "UNAVAILABLE",
      };
    }
    return {
      answer: UNAVAILABLE_MESSAGE,
      sources: [],
      citations: [],
      suggestedActions: [],
      status: "UNAVAILABLE",
    };
  }
}
