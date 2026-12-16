import { z } from "zod";

export const AI_MAX_MESSAGE_LENGTH = 500;
export const AI_MAX_HISTORY_MESSAGES = 6;
export const AI_MAX_HISTORY_ITEM_LENGTH = 1000;

export const aiChatHistoryItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .trim()
    .min(1, "Riwayat pesan tidak boleh kosong.")
    .max(AI_MAX_HISTORY_ITEM_LENGTH, "Riwayat pesan terlalu panjang."),
});

export const aiChatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Pesan tidak boleh kosong.")
    .max(
      AI_MAX_MESSAGE_LENGTH,
      `Pesan maksimal ${AI_MAX_MESSAGE_LENGTH} karakter.`,
    ),
  history: z
    .array(aiChatHistoryItemSchema)
    .max(AI_MAX_HISTORY_MESSAGES)
    .optional()
    .default([]),
});

export type AiChatHistoryItem = z.infer<typeof aiChatHistoryItemSchema>;
export type AiChatRequest = z.infer<typeof aiChatRequestSchema>;

export const aiFeedbackRequestSchema = z.object({
  messageId: z.string().trim().min(1, "ID pesan wajib diisi.").max(80),
  feedbackToken: z.string().trim().min(1, "Token feedback wajib diisi.").max(512),
  isHelpful: z.boolean(),
});

export type AiFeedbackRequest = z.infer<typeof aiFeedbackRequestSchema>;

export interface AiChatSource {
  title: string;
  sourceReference: string | null;
}

export interface AiChatCitation {
  id: string;
  title: string;
  category: string;
  sourceReference: string | null;
  sourceUrl: string | null;
}

export interface AiChatSuggestedAction {
  label: string;
  href: string;
}

export type AIAnswerStatus =
  | "ANSWERED"
  | "NO_CONTEXT"
  | "OUT_OF_DOMAIN"
  | "REFUSED"
  | "FATWA_REDIRECT"
  | "UNAVAILABLE"
  | "INVALID_INPUT";

export interface AiChatResponsePayload {
  answer: string;
  sources: AiChatSource[];
  status: AIAnswerStatus;
  messageId?: string;
  feedbackToken?: string;
  citations?: AiChatCitation[];
  suggestedActions?: AiChatSuggestedAction[];
}

export interface SuggestedFaqItem {
  id: string;
  question: string;
}
