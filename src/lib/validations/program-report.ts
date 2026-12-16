import { ProgramReportReason, ProgramReportStatus } from "@prisma/client";
import { z } from "zod";

export const PROGRAM_REPORT_REASON_LABELS: Record<ProgramReportReason, string> =
  {
    SUSPECTED_FRAUD: "Dugaan penipuan / penyalahgunaan",
    INACCURATE_INFO: "Informasi program tidak akurat",
    STALLED_DISTRIBUTION: "Penyaluran dana macet / tidak ada kabar",
    ALREADY_ENDED: "Program sudah selesai namun masih aktif",
    OTHER: "Alasan lainnya",
  };

export const PROGRAM_REPORT_STATUS_META: Record<
  ProgramReportStatus,
  { label: string; variant: "warning" | "success" | "neutral" }
> = {
  OPEN: { label: "Menunggu Tinjauan", variant: "warning" },
  REVIEWED: { label: "Ditindaklanjuti", variant: "success" },
  DISMISSED: { label: "Ditolak", variant: "neutral" },
};

export const createProgramReportSchema = z.object({
  programId: z.string().trim().min(1, "Program tidak valid"),
  reason: z.nativeEnum(ProgramReportReason, {
    errorMap: () => ({ message: "Pilih alasan pelaporan" }),
  }),
  details: z
    .string()
    .trim()
    .min(10, "Jelaskan kronologi atau detail minimal 10 karakter")
    .max(1000, "Detail maksimal 1000 karakter"),
  reporterEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format email tidak valid")
    .optional()
    .or(z.literal("")),
});

export const reviewProgramReportSchema = z.object({
  reportId: z.string().trim().min(1, "ID aduan tidak valid"),
  status: z.enum([ProgramReportStatus.REVIEWED, ProgramReportStatus.DISMISSED]),
  adminNote: z
    .string()
    .trim()
    .max(500, "Catatan admin maksimal 500 karakter")
    .optional()
    .or(z.literal("")),
  suspendProgram: z.boolean().optional().default(false),
});
