import { z } from "zod";
import { toMoneyCents } from "@/lib/utils/money";

export const MAX_LPJ_EVIDENCE_FILES = 5;

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/?[a-zA-Z][^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .trim();
}

export const organizerLpjSchema = z.object({
  lpjId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  withdrawalId: z.string().trim().min(1, "Pencairan PAID wajib dipilih."),
  title: z
    .string()
    .trim()
    .transform(stripHtmlTags)
    .pipe(
      z
        .string()
        .min(5, "Judul LPJ minimal 5 karakter.")
        .max(160, "Judul LPJ maksimal 160 karakter."),
    ),
  realizedAmount: z
    .string()
    .trim()
    .regex(/^\d+(?:\.\d{1,2})?$/, "Nominal realisasi harus berupa angka positif.")
    .refine(
      (v) => toMoneyCents(v) > 0n,
      "Nominal realisasi harus lebih dari Rp 0.",
    ),
  distributedAt: z.coerce.date({
    errorMap: () => ({ message: "Tanggal penyaluran tidak valid." }),
  }),
  recipientDescription: z
    .string()
    .trim()
    .transform(stripHtmlTags)
    .pipe(
      z
        .string()
        .min(10, "Deskripsi penerima manfaat minimal 10 karakter.")
        .max(500, "Deskripsi penerima manfaat maksimal 500 karakter."),
    ),
  activitySummary: z
    .string()
    .trim()
    .transform(stripHtmlTags)
    .pipe(
      z
        .string()
        .min(20, "Uraian kegiatan minimal 20 karakter.")
        .max(4000, "Uraian kegiatan maksimal 4000 karakter."),
    ),
  evidenceUrls: z
    .array(
      z
        .string()
        .trim()
        .refine(isSafeHttpUrl, "URL bukti harus diawali http:// atau https://."),
    )
    .max(MAX_LPJ_EVIDENCE_FILES, `Maksimal ${MAX_LPJ_EVIDENCE_FILES} bukti LPJ.`)
    .default([]),
  submitNow: z.boolean().default(true),
});

export const approveLpjSchema = z.object({
  lpjId: z.string().trim().min(1, "ID LPJ wajib diisi."),
});

export const requestLpjRevisionSchema = z.object({
  lpjId: z.string().trim().min(1, "ID LPJ wajib diisi."),
  revisionNote: z
    .string()
    .trim()
    .transform(stripHtmlTags)
    .pipe(
      z
        .string()
        .min(10, "Catatan revisi minimal 10 karakter.")
        .max(500, "Catatan revisi maksimal 500 karakter."),
    ),
});
