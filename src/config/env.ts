import "server-only";
import { z } from "zod";

const optionalNonEmpty = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().min(1).optional(),
);

const booleanFromEnv = z.preprocess((value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1") return true;
    if (normalized === "false" || normalized === "0" || normalized === "") return false;
  }
  return value;
}, z.boolean());

const positiveIntFromEnv = (fallback: number) =>
  z.preprocess((value) => {
    if (value === undefined || value === null) return fallback;
    if (typeof value === "string" && value.trim() === "") return fallback;
    return value;
  }, z.coerce.number().int().positive());

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().trim().min(1, "DATABASE_URL wajib diisi"),
  AUTH_SECRET: z.string().trim().min(1, "AUTH_SECRET wajib diisi"),
  AUTH_URL: optionalNonEmpty,
  APP_URL: z.string().trim().url("APP_URL harus berupa URL valid"),
  NEXT_PUBLIC_APP_URL: z
    .string()
    .trim()
    .url("NEXT_PUBLIC_APP_URL harus berupa URL valid"),
  MIDTRANS_SERVER_KEY: optionalNonEmpty,
  MIDTRANS_IS_PRODUCTION: booleanFromEnv.default(false),
  NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: optionalNonEmpty,
  CLOUDINARY_CLOUD_NAME: optionalNonEmpty,
  CLOUDINARY_API_KEY: optionalNonEmpty,
  CLOUDINARY_API_SECRET: optionalNonEmpty,
  AI_PROVIDER: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? "none" : value),
    z.enum(["none", "openai", "gemini", "anthropic"]).default("none"),
  ),
  AI_API_KEY: optionalNonEmpty,
  AI_MODEL: optionalNonEmpty,
  RATE_LIMIT_LOGIN_MAX: positiveIntFromEnv(5),
  RATE_LIMIT_LOGIN_WINDOW_MS: positiveIntFromEnv(900_000),
  RATE_LIMIT_REGISTER_MAX: positiveIntFromEnv(3),
  RATE_LIMIT_REGISTER_WINDOW_MS: positiveIntFromEnv(3_600_000),
  RATE_LIMIT_AI_GUEST_MAX: positiveIntFromEnv(10),
  RATE_LIMIT_AI_USER_MAX: positiveIntFromEnv(30),
  RATE_LIMIT_AI_WINDOW_MS: positiveIntFromEnv(600_000),
  RATE_LIMIT_AI_DAILY_GLOBAL_MAX: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.coerce.number().int().positive().optional(),
  ),
  TRUST_PROXY_HEADERS: booleanFromEnv.default(false),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(
  raw: Record<string, string | undefined>,
): ServerEnv {
  const result = serverEnvSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Konfigurasi environment server tidak valid: ${details}`);
  }
  return result.data;
}

let cachedEnv: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (!cachedEnv) {
    cachedEnv = parseServerEnv(process.env);
  }
  return cachedEnv;
}

export function isMidtransConfigured(
  raw: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(
    raw.MIDTRANS_SERVER_KEY?.trim() &&
      raw.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim(),
  );
}

export function isCloudinaryConfigured(
  raw: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(
    raw.CLOUDINARY_CLOUD_NAME?.trim() &&
      raw.CLOUDINARY_API_KEY?.trim() &&
      raw.CLOUDINARY_API_SECRET?.trim(),
  );
}

export function isAiConfigured(
  raw: Record<string, string | undefined> = process.env,
): boolean {
  const provider = raw.AI_PROVIDER?.trim().toLowerCase();
  return Boolean(provider && provider !== "none" && raw.AI_API_KEY?.trim());
}
