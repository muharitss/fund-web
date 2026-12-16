import { z } from "zod";
import { formatJakartaDateInput } from "@/lib/utils/format";

const DATE_INPUT_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const periodicReportTabSchema = z.enum(["donation", "zakat", "program"]);
export type PeriodicReportTab = z.infer<typeof periodicReportTabSchema>;

export const periodicReportFormatSchema = z.enum(["csv", "pdf"]);
export type PeriodicReportExportFormat = z.infer<typeof periodicReportFormatSchema>;

export function getDefaultJakartaMonthRange(now: Date = new Date()): {
  dateFrom: string;
  dateTo: string;
} {
  const today = formatJakartaDateInput(now);
  return {
    dateFrom: `${today.slice(0, 7)}-01`,
    dateTo: today,
  };
}

export const periodicReportFilterSchema = z
  .object({
    dateFrom: z
      .string()
      .trim()
      .regex(DATE_INPUT_REGEX, "Format tanggal mulai harus YYYY-MM-DD."),
    dateTo: z
      .string()
      .trim()
      .regex(DATE_INPUT_REGEX, "Format tanggal akhir harus YYYY-MM-DD."),
    categoryId: z.string().trim().max(64).optional(),
    organizerId: z.string().trim().max(64).optional(),
    tab: periodicReportTabSchema.optional().default("donation"),
    format: periodicReportFormatSchema.optional().default("csv"),
  })
  .refine((val) => val.dateFrom <= val.dateTo, {
    message: "Tanggal mulai tidak boleh melebihi tanggal akhir.",
    path: ["dateFrom"],
  });

export type PeriodicReportFilter = z.infer<typeof periodicReportFilterSchema>;
