import { ArticleStatus } from "@prisma/client";
import { z } from "zod";

function stripHtmlText(raw: string): string {
  return raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export const articleCoverUrlSchema = z
  .string()
  .trim()
  .min(1, "URL gambar sampul wajib diisi.")
  .refine(
    (v) => v.startsWith("https://") || v.startsWith("/"),
    "URL gambar sampul harus dimulai dengan https:// atau path lokal /.",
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
    .refine(
      (v) => stripHtmlText(v).length >= 100,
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
    .transform((v) => {
      if (!v) return null;
      const d = v instanceof Date ? v : new Date(v);
      return Number.isNaN(d.getTime()) ? null : d;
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
