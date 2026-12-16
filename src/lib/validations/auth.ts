import { z } from "zod";

export const MAX_PASSWORD_BYTES = 72;
export const MAX_EMAIL_LENGTH = 254;

const textEncoder = new TextEncoder();

export function isWithinPasswordByteLimit(password: string): boolean {
  return textEncoder.encode(password).length <= MAX_PASSWORD_BYTES;
}

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama minimal 2 karakter")
      .max(100, "Nama maksimal 100 karakter"),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(MAX_EMAIL_LENGTH, `Email maksimal ${MAX_EMAIL_LENGTH} karakter`)
      .email("Format email tidak valid"),
    password: z
      .string()
      .min(8, "Password minimal 8 karakter")
      .max(MAX_PASSWORD_BYTES, `Password maksimal ${MAX_PASSWORD_BYTES} karakter`)
      .regex(/[A-Za-z]/, "Password harus mengandung huruf")
      .regex(/[0-9]/, "Password harus mengandung angka")
      .refine(
        isWithinPasswordByteLimit,
        `Password maksimal ${MAX_PASSWORD_BYTES} byte`,
      ),
    confirmPassword: z
      .string()
      .min(1, "Konfirmasi password wajib diisi")
      .max(
        MAX_PASSWORD_BYTES,
        `Konfirmasi password maksimal ${MAX_PASSWORD_BYTES} karakter`,
      ),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(MAX_EMAIL_LENGTH, `Email maksimal ${MAX_EMAIL_LENGTH} karakter`)
    .email("Format email tidak valid"),
  password: z
    .string()
    .min(1, "Password wajib diisi")
    .max(MAX_PASSWORD_BYTES, `Password maksimal ${MAX_PASSWORD_BYTES} karakter`)
    .refine(
      isWithinPasswordByteLimit,
      `Password maksimal ${MAX_PASSWORD_BYTES} byte`,
    ),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(MAX_EMAIL_LENGTH, `Email maksimal ${MAX_EMAIL_LENGTH} karakter`)
    .email("Format email tidak valid"),
});

export const resetPasswordSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(32, "Tautan reset password tidak valid")
      .max(256, "Tautan reset password tidak valid"),
    password: z
      .string()
      .min(8, "Password minimal 8 karakter")
      .max(MAX_PASSWORD_BYTES, `Password maksimal ${MAX_PASSWORD_BYTES} karakter`)
      .regex(/[A-Za-z]/, "Password harus mengandung huruf")
      .regex(/[0-9]/, "Password harus mengandung angka")
      .refine(
        isWithinPasswordByteLimit,
        `Password maksimal ${MAX_PASSWORD_BYTES} byte`,
      ),
    confirmPassword: z
      .string()
      .min(1, "Konfirmasi password wajib diisi")
      .max(
        MAX_PASSWORD_BYTES,
        `Konfirmasi password maksimal ${MAX_PASSWORD_BYTES} karakter`,
      ),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirmPassword"],
  });

/** Hanya izinkan path internal relatif untuk mencegah open redirect. */
export function sanitizeCallbackUrl(
  raw: string | null | undefined,
  fallback = "/akun",
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    /[\r\n\t]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
