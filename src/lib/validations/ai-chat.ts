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

export interface AiChatSource {
  title: string;
  sourceReference: string | null;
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
}

export interface SuggestedFaqItem {
  id: string;
  question: string;
}
