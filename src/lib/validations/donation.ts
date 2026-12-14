import { z } from "zod";
import {
  DONATION_MAX_AMOUNT,
  DONATION_MESSAGE_MAX_LENGTH,
  DONATION_MIN_AMOUNT,
} from "@/config/donation";

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
export const INDONESIAN_PHONE_REGEX = /^(?:\+62|62|0)8[1-9][0-9]{7,11}$/;

/** Hapus karakter kontrol dan rapikan spasi ujung teks. */
export function sanitizePlainText(input: string): string {
  return input.replace(CONTROL_CHARS_REGEX, "").trim();
}

/** Normalisasi nomor WhatsApp Indonesia (hapus spasi, tanda hubung, kurung). */
export function normalizeIndonesianPhone(input: string): string {
  return sanitizePlainText(input).replace(/[\s()-]/g, "");
}

function optionalTrimmedString(maxLength: number) {
  return z.preprocess((value) => {
    if (typeof value !== "string") return value;
    const cleaned = sanitizePlainText(value);
    return cleaned === "" ? undefined : cleaned;
  }, z.string().max(maxLength).optional());
}

export const createDonationSchema = z
  .object({
    programId: z
      .string()
      .trim()
      .min(1, "Program wajib dipilih")
      .max(64, "ID program tidak valid"),
    amount: z
      .number({
        required_error: "Nominal donasi wajib diisi",
        invalid_type_error: "Nominal donasi harus berupa angka",
      })
      .int("Nominal donasi harus bilangan bulat Rupiah")
      .min(
        DONATION_MIN_AMOUNT,
        `Nominal minimal Rp ${DONATION_MIN_AMOUNT.toLocaleString("id-ID")}`,
      )
      .max(
        DONATION_MAX_AMOUNT,
        `Nominal maksimal Rp ${DONATION_MAX_AMOUNT.toLocaleString("id-ID")}`,
      ),
    donorName: z.preprocess(
      (value) => (typeof value === "string" ? sanitizePlainText(value) : value),
      z
        .string({ required_error: "Nama lengkap wajib diisi" })
        .min(2, "Nama minimal 2 karakter")
        .max(100, "Nama maksimal 100 karakter"),
    ),
    donorEmail: z.preprocess((value) => {
      if (typeof value !== "string") return value;
      const cleaned = sanitizePlainText(value).toLowerCase();
      return cleaned === "" ? undefined : cleaned;
    }, z.string().email("Format email tidak valid").max(120, "Email maksimal 120 karakter").optional()),
    donorPhone: z.preprocess((value) => {
      if (typeof value !== "string") return value;
      const normalized = normalizeIndonesianPhone(value);
      return normalized === "" ? undefined : normalized;
    }, z.string().regex(INDONESIAN_PHONE_REGEX, "Format nomor WhatsApp Indonesia tidak valid (contoh: 081234567890)").optional()),
    onBehalfOf: z.preprocess((value) => {
      if (typeof value !== "string") return value;
      const cleaned = sanitizePlainText(value);
      return cleaned === "" ? undefined : cleaned;
    }, z.string().min(2, "Nama penerima atas nama minimal 2 karakter").max(100, "Nama penerima atas nama maksimal 100 karakter").optional()),
    isAnonymous: z.boolean().default(false),
    message: optionalTrimmedString(DONATION_MESSAGE_MAX_LENGTH),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.donorEmail && !data.donorPhone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["donorEmail"],
        message: "Isi email atau nomor WhatsApp (minimal salah satu)",
      });
    }
  });

export type CreateDonationInput = z.infer<typeof createDonationSchema>;

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8)
  .max(128)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .optional();

export const createSnapRequestSchema = z
  .object({
    donationId: z.string().trim().min(1).max(64).optional(),
    zakatTransactionId: z.string().trim().min(1).max(64).optional(),
    orderId: z.string().trim().min(1).max(64).optional(),
  })
  .strict()
  .refine(
    (data) =>
      Boolean(data.donationId || data.zakatTransactionId || data.orderId),
    {
      message: "donationId, zakatTransactionId, atau orderId wajib diisi",
    },
  );

export const reconcileRequestSchema = z
  .object({
    orderId: z
      .string()
      .trim()
      .min(1, "orderId wajib diisi")
      .max(64, "orderId tidak valid"),
  })
  .strict();

export const donationHistoryStatusFilterSchema = z.enum([
  "semua",
  "berhasil",
  "menunggu",
  "gagal",
]);

export type DonationHistoryStatusFilter = z.infer<
  typeof donationHistoryStatusFilterSchema
>;

export const historySearchSchema = z.preprocess((value) => {
  if (typeof value !== "string") return undefined;
  const cleaned = sanitizePlainText(value);
  return cleaned.length >= 2 ? cleaned.slice(0, 100) : undefined;
}, z.string().min(2).max(100).optional());

export const donationHistoryQuerySchema = z.object({
  status: donationHistoryStatusFilterSchema.catch("semua"),
  halaman: z.coerce.number().int().positive().catch(1),
  q: historySearchSchema.catch(undefined),
});

export type DonationHistoryQuery = z.infer<typeof donationHistoryQuerySchema>;
