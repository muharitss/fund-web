import { AIKnowledgeCategory, AIKnowledgeStatus } from "@prisma/client";
import { z } from "zod";

export const RELIGIOUS_AI_CATEGORIES: readonly AIKnowledgeCategory[] = [
  AIKnowledgeCategory.ZAKAT,
  AIKnowledgeCategory.SEDEKAH,
  AIKnowledgeCategory.WAKAF,
  AIKnowledgeCategory.QURAN,
];

export function isReligiousAICategory(category: AIKnowledgeCategory): boolean {
  return RELIGIOUS_AI_CATEGORIES.includes(category);
}

export function validatePublishSourceRequirement(
  category: AIKnowledgeCategory,
  sourceReference: string | null | undefined,
): string | null {
  if (isReligiousAICategory(category) && (!sourceReference || sourceReference.trim().length < 5)) {
    return "Kategori keagamaan (Zakat, Sedekah, Wakaf, Al-Qur'an) wajib mengisi rujukan sumber (minimal 5 karakter) sebelum dipublikasikan.";
  }
  return null;
}

export function detectManualNisabWarning(content: string): string | null {
  if (/nisab/i.test(content) && /\b(?:rp\s*[\d.,]+|\d+\s*(?:juta|ribu|gram))\b/i.test(content)) {
    return "Terdeteksi penyebutan angka nisab atau gram emas secara manual. Pastikan merujuk ke Konfigurasi Zakat platform atau cantumkan rujukan resmi agar tidak kedaluwarsa.";
  }
  return null;
}

export const aiKnowledgeInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Judul minimal 5 karakter.")
    .max(150, "Judul maksimal 150 karakter."),
  content: z
    .string()
    .trim()
    .min(20, "Isi pengetahuan minimal 20 karakter.")
    .max(5000, "Isi pengetahuan maksimal 5000 karakter."),
  category: z.nativeEnum(AIKnowledgeCategory),
  sourceReference: z
    .string()
    .trim()
    .max(500, "Rujukan sumber maksimal 500 karakter.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  sourceUrl: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine(
      (v) => v === null || v.startsWith("https://"),
      "URL sumber harus menggunakan protokol https://.",
    ),
  status: z.nativeEnum(AIKnowledgeStatus).default(AIKnowledgeStatus.DRAFT),
  isDemo: z.boolean().default(false),
});

export const aiFaqInputSchema = z.object({
  question: z
    .string()
    .trim()
    .min(5, "Pertanyaan minimal 5 karakter.")
    .max(200, "Pertanyaan maksimal 200 karakter."),
  answer: z
    .string()
    .trim()
    .min(10, "Jawaban minimal 10 karakter.")
    .max(3000, "Jawaban maksimal 3000 karakter."),
  category: z.nativeEnum(AIKnowledgeCategory),
  sourceReference: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  status: z.nativeEnum(AIKnowledgeStatus).default(AIKnowledgeStatus.DRAFT),
  isDemo: z.boolean().default(false),
});
