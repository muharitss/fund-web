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
  })
  .strict();

export type ProgramUpdateInput = z.infer<typeof programUpdateSchema>;
