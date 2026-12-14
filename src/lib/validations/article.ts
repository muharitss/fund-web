import { ArticleStatus } from "@prisma/client";
import { z } from "zod";
import { sanitizeHtml } from "@/lib/utils/sanitize";
import { stripHtmlToText } from "./program";

function isAllowedCoverUrl(value: string): boolean {
  if (value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.hostname === "res.cloudinary.com";
  } catch {
    return false;
  }
}

function parseJakartaDateTime(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}+07:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00+07:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export const articleCoverUrlSchema = z
  .string()
  .trim()
  .min(1, "URL gambar sampul wajib diisi.")
  .max(500, "URL gambar sampul maksimal 500 karakter.")
  .refine(
    isAllowedCoverUrl,
    "URL gambar sampul harus berupa path lokal (/) atau URL https://res.cloudinary.com yang valid.",
  );

export const articleInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(10, "Judul artikel minimal 10 karakter.")
    .max(150, "Judul artikel maksimal 150 karakter."),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.")
    .max(140)
    .optional()
    .or(z.literal("")),
  excerpt: z
    .string()
    .trim()
    .min(10, "Ringkasan artikel minimal 10 karakter.")
    .max(200, "Ringkasan artikel maksimal 200 karakter."),
  content: z
    .string()
    .trim()
    .max(100_000, "Isi artikel maksimal 100.000 karakter.")
    .refine(
      (v) => stripHtmlToText(sanitizeHtml(v)).length >= 100,
      "Isi artikel minimal 100 karakter teks.",
    ),
  categoryId: z.string().trim().min(1, "Kategori artikel wajib dipilih."),
  coverImageUrl: articleCoverUrlSchema,
  coverImagePublicId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  authorName: z
    .string()
    .trim()
    .min(2, "Nama penulis wajib diisi.")
    .max(80, "Nama penulis maksimal 80 karakter."),
  sourceNote: z
    .string()
    .trim()
    .max(500, "Catatan sumber maksimal 500 karakter.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  isFeatured: z.boolean().default(false),
  status: z.nativeEnum(ArticleStatus).default(ArticleStatus.DRAFT),
  publishedAt: z
    .union([z.string(), z.date(), z.null(), z.undefined()])
    .transform((v, ctx) => {
      if (v === null || v === undefined) return null;
      if (v instanceof Date) {
        if (Number.isNaN(v.getTime())) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Format tanggal terbit tidak valid.",
          });
          return z.NEVER;
        }
        return v;
      }
      const trimmed = v.trim();
      if (!trimmed) return null;
      const parsed = parseJakartaDateTime(trimmed);
      if (!parsed) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Format tanggal terbit tidak valid.",
        });
        return z.NEVER;
      }
      return parsed;
    }),
});

export const articleCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama kategori minimal 2 karakter.")
    .max(60, "Nama kategori maksimal 60 karakter."),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});
