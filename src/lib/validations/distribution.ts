import { FundType, ZakatAsnaf } from "@prisma/client";
import { z } from "zod";

export const createDistributionSchema = z
  .object({
    programId: z.string().trim().min(1, "Program wajib dipilih."),
    withdrawalId: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    amount: z
      .string()
      .trim()
      .regex(/^\d+(?:\.\d{1,2})?$/, "Nominal penyaluran harus angka positif.")
      .refine((v) => Number(v) > 0, "Nominal penyaluran harus lebih dari nol."),
    distributedAt: z.coerce.date(),
    recipientDescription: z
      .string()
      .trim()
      .min(10, "Deskripsi penerima manfaat minimal 10 karakter (tanpa data pribadi).")
      .max(500, "Deskripsi penerima maksimal 500 karakter."),
    description: z
      .string()
      .trim()
      .min(10, "Keterangan penyaluran minimal 10 karakter.")
      .max(2000, "Keterangan maksimal 2000 karakter."),
    fundType: z.nativeEnum(FundType).default(FundType.DONATION),
    zakatAsnaf: z.preprocess(
      (v) => (v === "" || v === undefined ? null : v),
      z.nativeEnum(ZakatAsnaf).nullable(),
    ),
    beneficiaryCount: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
      z
        .number({ invalid_type_error: "Jumlah penerima manfaat harus berupa angka." })
        .int("Jumlah penerima manfaat harus bilangan bulat.")
        .min(1, "Jumlah penerima manfaat minimal 1.")
        .max(1_000_000, "Jumlah penerima manfaat melebihi batas wajar.")
        .nullable(),
    ),
    isDemo: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.fundType === FundType.ZAKAT && !data.zakatAsnaf) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["zakatAsnaf"],
        message: "Penyaluran dana Zakat wajib memilih salah satu golongan 8 Asnaf.",
      });
    }
    if (data.fundType !== FundType.ZAKAT && data.zakatAsnaf !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["zakatAsnaf"],
        message: "Golongan Asnaf hanya berlaku untuk penyaluran dana Zakat.",
      });
    }
  });

export const createDistributionReportSchema = z
  .object({
    programId: z.string().trim().min(1, "Program wajib dipilih."),
    title: z
      .string()
      .trim()
      .min(8, "Judul laporan minimal 8 karakter.")
      .max(150, "Judul laporan maksimal 150 karakter."),
    summary: z
      .string()
      .trim()
      .min(20, "Ringkasan laporan minimal 20 karakter.")
      .max(5000, "Ringkasan laporan maksimal 5000 karakter."),
    periodStart: z.coerce.date(),
    periodEnd: z.coerce.date(),
    distributionIds: z
      .array(z.string().trim().min(1))
      .min(1, "Pilih minimal 1 entri penyaluran untuk laporan."),
    attachmentUrls: z
      .array(
        z
          .string()
          .trim()
          .url("URL lampiran tidak valid.")
          .refine((u) => u.startsWith("https://"), "Lampiran wajib menggunakan https://."),
      )
      .max(6)
      .optional(),
    revisionOfId: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    revisionNote: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    isDemo: z.boolean().default(false),
  })
  .refine((data) => data.periodEnd >= data.periodStart, {
    message: "Tanggal akhir periode harus sama atau setelah tanggal awal.",
    path: ["periodEnd"],
  })
  .refine(
    (data) =>
      !data.revisionOfId ||
      (data.revisionNote !== null && data.revisionNote.length >= 10),
    {
      message: "Catatan revisi minimal 10 karakter saat merevisi laporan terbit.",
      path: ["revisionNote"],
    },
  );
