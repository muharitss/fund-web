import { z } from "zod";
import { PROGRAM_MAX_TARGET, PROGRAM_MIN_TARGET } from "@/config/program";

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const optionalSupportingDocUrlSchema = z
  .string()
  .trim()
  .max(300, "Tautan dokumen maksimal 300 karakter.")
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined))
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val),
    "Tautan dokumen pendukung harus diawali http:// atau https://.",
  );

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined));

export const saveProgramSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(10, "Judul program minimal 10 karakter.")
      .max(120, "Judul program maksimal 120 karakter."),
    categoryId: z.string().trim().min(1, "Kategori program wajib dipilih."),
    summary: z
      .string()
      .trim()
      .min(20, "Ringkasan program minimal 20 karakter.")
      .max(200, "Ringkasan program maksimal 200 karakter."),
    description: z
      .string()
      .trim()
      .refine(
        (val) => stripHtmlToText(val).length >= 100,
        "Deskripsi lengkap program minimal 100 karakter.",
      ),
    targetAmount: z.coerce
      .number()
      .int("Target dana harus berupa bilangan bulat Rupiah.")
      .min(
        PROGRAM_MIN_TARGET,
        `Target dana minimal Rp ${PROGRAM_MIN_TARGET.toLocaleString("id-ID")}.`,
      )
      .max(
        PROGRAM_MAX_TARGET,
        `Target dana maksimal Rp ${PROGRAM_MAX_TARGET.toLocaleString("id-ID")}.`,
      ),
    startDate: z
      .string()
      .trim()
      .min(1, "Tanggal mulai wajib diisi.")
      .refine((val) => !Number.isNaN(new Date(val).getTime()), "Tanggal mulai tidak valid."),
    endDate: optionalDateSchema.refine(
      (val) => !val || !Number.isNaN(new Date(val).getTime()),
      "Tanggal selesai tidak valid.",
    ),
    supportingDocUrl: optionalSupportingDocUrlSchema,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.endDate) {
      const start = new Date(data.startDate);
      const end = new Date(data.endDate);
      if (end.getTime() <= start.getTime()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["endDate"],
          message: "Tanggal selesai harus setelah tanggal mulai.",
        });
      }
    }
  });

export type SaveProgramInput = z.infer<typeof saveProgramSchema>;

export function validateProgramForSubmission(program: {
  coverImageUrl: string;
  description: string;
  targetAmount: { toString(): string } | number;
}): string[] {
  const errors: string[] = [];
  if (!program.coverImageUrl.trim()) {
    errors.push("Gambar sampul program wajib diunggah sebelum diajukan.");
  }
  if (stripHtmlToText(program.description).length < 100) {
    errors.push("Deskripsi program minimal 100 karakter.");
  }
  const target = Number(program.targetAmount.toString());
  if (!Number.isInteger(target) || target < PROGRAM_MIN_TARGET || target > PROGRAM_MAX_TARGET) {
    errors.push(
      `Target dana harus antara Rp ${PROGRAM_MIN_TARGET.toLocaleString("id-ID")} dan Rp ${PROGRAM_MAX_TARGET.toLocaleString("id-ID")}.`,
    );
  }
  return errors;
}
