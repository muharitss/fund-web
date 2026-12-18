import { z } from "zod";
import {
  DONATION_MAX_AMOUNT,
  DONATION_MESSAGE_MAX_LENGTH,
  DONATION_MIN_AMOUNT,
} from "@/config/donation";
import { formatRupiah } from "@/lib/utils/format";
import { PACKAGE_MAX_QUANTITY } from "@/lib/validations/program-package";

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

const DONOR_EMAIL_MAX_LENGTH = 120;
const PHONE_CANDIDATE_REGEX = /^[+\d\s()-]+$/;
const DONOR_EMAIL_SCHEMA = z
  .string()
  .max(DONOR_EMAIL_MAX_LENGTH, `Email maksimal ${DONOR_EMAIL_MAX_LENGTH} karakter`)
  .email("Format email tidak valid (contoh: nama@contoh.com)");

export type DonorContactParseResult =
  | { ok: true; type: "email"; value: string }
  | { ok: true; type: "phone"; value: string }
  | {
      ok: false;
      type: "empty" | "email" | "phone" | "unknown";
      error: string;
    };

/** Deteksi dan validasi input kontak tunggal sebagai email atau nomor WhatsApp Indonesia. */
export function parseDonorContact(raw: string): DonorContactParseResult {
  const cleaned = sanitizePlainText(raw);
  if (!cleaned) {
    return {
      ok: false,
      type: "empty",
      error: "Email atau nomor WhatsApp wajib diisi",
    };
  }

  if (cleaned.includes("@")) {
    const parsed = DONOR_EMAIL_SCHEMA.safeParse(cleaned.toLowerCase());
    if (parsed.success) {
      return { ok: true, type: "email", value: parsed.data };
    }
    return {
      ok: false,
      type: "email",
      error:
        parsed.error.issues[0]?.message ??
        "Format email tidak valid (contoh: nama@contoh.com)",
    };
  }

  if (/\d/.test(cleaned) && PHONE_CANDIDATE_REGEX.test(cleaned)) {
    const normalized = normalizeIndonesianPhone(cleaned);
    if (INDONESIAN_PHONE_REGEX.test(normalized)) {
      return { ok: true, type: "phone", value: normalized };
    }
    return {
      ok: false,
      type: "phone",
      error:
        "Format nomor WhatsApp Indonesia tidak valid (contoh: 081234567890 atau +6281234567890)",
    };
  }

  return {
    ok: false,
    type: "unknown",
    error:
      "Masukkan email yang valid atau nomor WhatsApp Indonesia (contoh: nama@contoh.com atau 081234567890)",
  };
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
    packageId: z
      .string()
      .trim()
      .min(1, "Paket donasi tidak valid")
      .max(64, "ID paket tidak valid")
      .optional(),
    packageQuantity: z
      .number({ invalid_type_error: "Jumlah unit paket harus berupa angka" })
      .int("Jumlah unit paket harus bilangan bulat")
      .min(1, "Jumlah unit paket minimal 1")
      .max(PACKAGE_MAX_QUANTITY, `Jumlah unit paket maksimal ${PACKAGE_MAX_QUANTITY}`)
      .optional(),
    amount: z
      .number({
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
      )
      .optional(),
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
    wakafPledgeAccepted: z.boolean().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.packageId && data.packageQuantity === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["packageQuantity"],
        message: "Jumlah unit paket wajib diisi",
      });
    }
    if (!data.packageId && data.packageQuantity !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["packageId"],
        message: "Paket donasi wajib dipilih",
      });
    }
    if (!data.packageId && data.amount === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["amount"],
        message: "Nominal donasi wajib diisi",
      });
    }
    if (!data.donorEmail && !data.donorPhone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["donorEmail"],
        message: "Isi email atau nomor WhatsApp (minimal salah satu)",
      });
    }
  });

export type CreateDonationInput = z.infer<typeof createDonationSchema>;

/** Susun teks ikrar niat wakaf digital secara konsisten di client dan server. */
export function buildWakafPledgeText(input: {
  wakifName: string;
  onBehalfOf?: string | null;
  amount: number;
  programTitle: string;
}): string {
  const actorName = input.onBehalfOf?.trim() || input.wakifName.trim();
  const formatted = formatRupiah(input.amount);
  return `Saya, ${actorName}, dengan ikhlas berniat mewakafkan dana sebesar ${formatted} untuk program "${input.programTitle}" melalui lembaga pengelola sebagai wakaf tunai/kontribusi wakaf digital.`;
}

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
    fidyahTransactionId: z.string().trim().min(1).max(64).optional(),
    orderId: z.string().trim().min(1).max(64).optional(),
  })
  .strict()
  .refine(
    (data) =>
      Boolean(
        data.donationId ||
          data.zakatTransactionId ||
          data.fidyahTransactionId ||
          data.orderId,
      ),
    {
      message:
        "donationId, zakatTransactionId, fidyahTransactionId, atau orderId wajib diisi",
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
