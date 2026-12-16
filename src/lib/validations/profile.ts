import { z } from "zod";
import {
  isWithinPasswordByteLimit,
  MAX_PASSWORD_BYTES,
} from "@/lib/validations/auth";
import {
  INDONESIAN_PHONE_REGEX,
  normalizeIndonesianPhone,
  sanitizePlainText,
} from "@/lib/validations/donation";

function optionalNullableText(maxLength: number, label: string) {
  return z.preprocess(
    (value) => {
      if (value === undefined || value === null) return null;
      if (typeof value !== "string") return value;
      const cleaned = sanitizePlainText(value);
      return cleaned === "" ? null : cleaned;
    },
    z
      .string()
      .max(maxLength, `${label} maksimal ${maxLength} karakter`)
      .nullable(),
  );
}

// Skema non-strict agar field terlarang (role, email, isActive) otomatis diabaikan.
export const updateProfileSchema = z.object({
  name: z.preprocess(
    (value) => (typeof value === "string" ? sanitizePlainText(value) : value),
    z
      .string({ required_error: "Nama wajib diisi" })
      .min(2, "Nama minimal 2 karakter")
      .max(100, "Nama maksimal 100 karakter"),
  ),
  phone: z.preprocess(
    (value) => {
      if (value === undefined || value === null) return null;
      if (typeof value !== "string") return value;
      const normalized = normalizeIndonesianPhone(value);
      return normalized === "" ? null : normalized;
    },
    z
      .string()
      .regex(
        INDONESIAN_PHONE_REGEX,
        "Format nomor telepon Indonesia tidak valid (contoh: 081234567890)",
      )
      .nullable(),
  ),
  address: optionalNullableText(300, "Alamat"),
  bio: optionalNullableText(300, "Bio"),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: "Password saat ini wajib diisi" })
      .min(1, "Password saat ini wajib diisi")
      .max(
        MAX_PASSWORD_BYTES,
        `Password maksimal ${MAX_PASSWORD_BYTES} karakter`,
      )
      .refine(
        isWithinPasswordByteLimit,
        `Password maksimal ${MAX_PASSWORD_BYTES} byte`,
      ),
    newPassword: z
      .string({ required_error: "Password baru wajib diisi" })
      .min(8, "Password baru minimal 8 karakter")
      .max(
        MAX_PASSWORD_BYTES,
        `Password baru maksimal ${MAX_PASSWORD_BYTES} karakter`,
      )
      .regex(/[A-Za-z]/, "Password baru harus mengandung huruf")
      .regex(/[0-9]/, "Password baru harus mengandung angka")
      .refine(
        isWithinPasswordByteLimit,
        `Password baru maksimal ${MAX_PASSWORD_BYTES} byte`,
      ),
    confirmNewPassword: z
      .string({ required_error: "Konfirmasi password baru wajib diisi" })
      .min(1, "Konfirmasi password baru wajib diisi")
      .max(
        MAX_PASSWORD_BYTES,
        `Konfirmasi password baru maksimal ${MAX_PASSWORD_BYTES} karakter`,
      ),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: "Konfirmasi password baru tidak cocok",
    path: ["confirmNewPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "Password baru harus berbeda dari password saat ini",
    path: ["newPassword"],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const ANONYMIZE_CONFIRMATION_TEXT = "HAPUS AKUN SAYA";

export const anonymizeAccountSchema = z.object({
  currentPassword: z
    .string({ required_error: "Password saat ini wajib diisi" })
    .min(1, "Password saat ini wajib diisi")
    .max(
      MAX_PASSWORD_BYTES,
      `Password maksimal ${MAX_PASSWORD_BYTES} karakter`,
    )
    .refine(
      isWithinPasswordByteLimit,
      `Password maksimal ${MAX_PASSWORD_BYTES} byte`,
    ),
  confirmationText: z
    .string({ required_error: "Konfirmasi penutupan akun wajib diisi" })
    .trim()
    .refine(
      (value) => value.toUpperCase() === ANONYMIZE_CONFIRMATION_TEXT,
      `Ketik "${ANONYMIZE_CONFIRMATION_TEXT}" untuk mengonfirmasi`,
    ),
});

export type AnonymizeAccountInput = z.infer<typeof anonymizeAccountSchema>;
