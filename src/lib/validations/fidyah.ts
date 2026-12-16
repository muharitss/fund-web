import { z } from "zod";
import { DONATION_MAX_AMOUNT, DONATION_MIN_AMOUNT } from "@/config/donation";
import { FIDYAH_MAX_DAYS, KAFARAT_MAX_MEALS } from "@/config/zakat";
import {
  INDONESIAN_PHONE_REGEX,
  normalizeIndonesianPhone,
  sanitizePlainText,
} from "@/lib/validations/donation";

export const fidyahCalculationInputSchema = z
  .object({
    type: z.literal("FIDYAH"),
    days: z
      .number({
        required_error: "Jumlah hari fidyah wajib diisi",
        invalid_type_error: "Jumlah hari harus berupa angka",
      })
      .int("Jumlah hari harus bilangan bulat")
      .min(1, "Jumlah hari minimal 1")
      .max(FIDYAH_MAX_DAYS, `Jumlah hari maksimal ${FIDYAH_MAX_DAYS}`),
    reason: z.preprocess(
      (value) => (typeof value === "string" ? sanitizePlainText(value) : value),
      z.string().max(200, "Catatan alasan maksimal 200 karakter").optional(),
    ),
  })
  .strict();

export const kafaratCalculationInputSchema = z
  .object({
    type: z.literal("KAFARAT"),
    mode: z.enum(["MEALS", "FIXED_AMOUNT"]).default("MEALS"),
    mealCount: z
      .number({ invalid_type_error: "Jumlah penerima makan harus berupa angka" })
      .int("Jumlah penerima makan harus bilangan bulat")
      .min(1, "Jumlah penerima makan minimal 1")
      .max(KAFARAT_MAX_MEALS, `Jumlah penerima makan maksimal ${KAFARAT_MAX_MEALS}`)
      .default(10),
    fixedAmount: z
      .number({ invalid_type_error: "Nominal kafarat harus berupa angka" })
      .int("Nominal kafarat harus bilangan bulat Rupiah")
      .min(
        DONATION_MIN_AMOUNT,
        `Nominal minimal Rp ${DONATION_MIN_AMOUNT.toLocaleString("id-ID")}`,
      )
      .max(
        DONATION_MAX_AMOUNT,
        `Nominal maksimal Rp ${DONATION_MAX_AMOUNT.toLocaleString("id-ID")}`,
      )
      .optional(),
  })
  .strict();

export const fidyahKafaratCalculationSchema = z
  .discriminatedUnion("type", [
    fidyahCalculationInputSchema,
    kafaratCalculationInputSchema,
  ])
  .superRefine((data, ctx) => {
    if (
      data.type === "KAFARAT" &&
      data.mode === "FIXED_AMOUNT" &&
      data.fixedAmount === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fixedAmount"],
        message: "Nominal kafarat wajib diisi",
      });
    }
  });

export type FidyahKafaratCalculationInput = z.infer<
  typeof fidyahKafaratCalculationSchema
>;

export const createFidyahTransactionSchema = z
  .object({
    calculation: fidyahKafaratCalculationSchema,
    expectedConfigId: z.string().trim().min(1).max(64).optional(),
    payerName: z.preprocess(
      (value) => (typeof value === "string" ? sanitizePlainText(value) : value),
      z
        .string({ required_error: "Nama penunai wajib diisi" })
        .min(2, "Nama minimal 2 karakter")
        .max(100, "Nama maksimal 100 karakter"),
    ),
    payerEmail: z.preprocess((value) => {
      if (typeof value !== "string") return value;
      const cleaned = sanitizePlainText(value).toLowerCase();
      return cleaned === "" ? undefined : cleaned;
    }, z.string().email("Format email tidak valid").max(120, "Email maksimal 120 karakter").optional()),
    payerPhone: z.preprocess((value) => {
      if (typeof value !== "string") return value;
      const normalized = normalizeIndonesianPhone(value);
      return normalized === "" ? undefined : normalized;
    }, z.string().regex(INDONESIAN_PHONE_REGEX, "Format nomor WhatsApp Indonesia tidak valid (contoh: 081234567890)").optional()),
    isAnonymous: z.boolean().default(false),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.payerEmail && !data.payerPhone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["payerEmail"],
        message: "Isi email atau nomor WhatsApp (minimal salah satu)",
      });
    }
  });

export type CreateFidyahTransactionInput = z.infer<
  typeof createFidyahTransactionSchema
>;
