import { z } from "zod";
import { stripHtmlToText } from "./program";

export const programUpdateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, "Judul kabar minimal 5 karakter.")
      .max(120, "Judul kabar maksimal 120 karakter."),
    content: z
      .string()
      .trim()
      .refine(
        (val) => stripHtmlToText(val).length >= 20,
        "Isi kabar terbaru minimal 20 karakter.",
      ),
    publishedAt: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined))
      .refine(
        (val) => !val || !Number.isNaN(new Date(val).getTime()),
        "Tanggal publikasi tidak valid.",
      ),
  })
  .strict();

export type ProgramUpdateInput = z.infer<typeof programUpdateSchema>;
