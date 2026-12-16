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

const appEnvFromEnv = (rawNodeEnv?: string) =>
  z.preprocess(
    (value) => {
      if (typeof value === "string" && value.trim() !== "") {
        return value.trim().toLowerCase();
      }
      return rawNodeEnv === "production" ? "production" : "development";
    },
    z.enum(["development", "staging", "production"]),
  );

const buildServerEnvSchema = (rawNodeEnv?: string) =>
  z.object({
    APP_ENV: appEnvFromEnv(rawNodeEnv),
    DATABASE_URL: z.string().trim().min(1, "DATABASE_URL wajib diisi"),
    AUTH_SECRET: z.string().trim().min(1, "AUTH_SECRET wajib diisi"),
    AUTH_URL: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.string().trim().url("AUTH_URL harus berupa URL valid").optional(),
    ),
    AUTH_TRUST_HOST: booleanFromEnv.default(false),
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
      z.enum(["none", "gemini"]).default("none"),
    ),
    AI_API_KEY: optionalNonEmpty,
    AI_MODEL: optionalNonEmpty,
    EMAIL_PROVIDER: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? "mock" : value),
      z.enum(["mock", "resend"]).default("mock"),
    ),
    EMAIL_API_KEY: optionalNonEmpty,
    EMAIL_FROM: optionalNonEmpty,
    RATE_LIMIT_LOGIN_MAX: positiveIntFromEnv(5),
    RATE_LIMIT_LOGIN_IP_MAX: positiveIntFromEnv(25),
    RATE_LIMIT_LOGIN_WINDOW_MS: positiveIntFromEnv(900_000),
    RATE_LIMIT_REGISTER_MAX: positiveIntFromEnv(3),
    RATE_LIMIT_REGISTER_WINDOW_MS: positiveIntFromEnv(3_600_000),
    RATE_LIMIT_DONATION_MAX: positiveIntFromEnv(10),
    RATE_LIMIT_DONATION_WINDOW_MS: positiveIntFromEnv(600_000),
    RATE_LIMIT_ZAKAT_MAX: positiveIntFromEnv(10),
    RATE_LIMIT_ZAKAT_WINDOW_MS: positiveIntFromEnv(600_000),
    RATE_LIMIT_AI_GUEST_MAX: positiveIntFromEnv(10),
    RATE_LIMIT_AI_USER_MAX: positiveIntFromEnv(30),
    RATE_LIMIT_AI_WINDOW_MS: positiveIntFromEnv(600_000),
    RATE_LIMIT_AI_DAILY_GLOBAL_MAX: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.coerce.number().int().positive().optional(),
    ),
    UPSTASH_REDIS_REST_URL: optionalNonEmpty,
    UPSTASH_REDIS_REST_TOKEN: optionalNonEmpty,
    RATE_LIMIT_REQUIRE_REDIS: booleanFromEnv.default(false),
    TRUST_PROXY_HEADERS: booleanFromEnv.default(false),
    WITHDRAWAL_ENFORCE_DUAL_CONTROL: booleanFromEnv.default(true),
    CRON_SECRET: optionalNonEmpty,
    HEALTH_READY_TOKEN: optionalNonEmpty,
    SENTRY_DSN: optionalNonEmpty,
    ALLOW_PROD_SEED: booleanFromEnv.default(false),
  });

export type ServerEnv = z.infer<ReturnType<typeof buildServerEnvSchema>>;

export function validateProductionEnv(
  parsed: ServerEnv,
  raw: Record<string, string | undefined>,
): void {
  const errors: string[] = [];

  if (parsed.ALLOW_PROD_SEED) {
    errors.push("ALLOW_PROD_SEED wajib tidak aktif (false/kosong) di production");
  }

  if (!parsed.MIDTRANS_SERVER_KEY || !parsed.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY) {
    errors.push(
      "MIDTRANS_SERVER_KEY dan NEXT_PUBLIC_MIDTRANS_CLIENT_KEY wajib diisi (mode mock dilarang di production)",
    );
  }

  if (parsed.AUTH_SECRET.length < 32) {
    errors.push("AUTH_SECRET minimal 32 karakter di production");
  }

  if (parsed.APP_ENV !== "development") {
    if (!parsed.APP_URL.startsWith("https://")) {
      errors.push("APP_URL wajib menggunakan https:// di staging/production");
    }
    if (!parsed.NEXT_PUBLIC_APP_URL.startsWith("https://")) {
      errors.push(
        "NEXT_PUBLIC_APP_URL wajib menggunakan https:// di staging/production",
      );
    }
    if (parsed.AUTH_URL && !parsed.AUTH_URL.startsWith("https://")) {
      errors.push("AUTH_URL wajib menggunakan https:// di staging/production");
    }
  }

  if (!parsed.AUTH_URL && !parsed.AUTH_TRUST_HOST && raw.VERCEL !== "1") {
    errors.push("AUTH_URL atau AUTH_TRUST_HOST=true wajib diatur di production");
  }

  const hasRedisUrl = Boolean(parsed.UPSTASH_REDIS_REST_URL);
  const hasRedisToken = Boolean(parsed.UPSTASH_REDIS_REST_TOKEN);
  if (hasRedisUrl !== hasRedisToken) {
    errors.push(
      "UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN harus diisi bersamaan",
    );
  }
  if (
    parsed.APP_ENV !== "development" &&
    parsed.UPSTASH_REDIS_REST_URL &&
    !parsed.UPSTASH_REDIS_REST_URL.startsWith("https://")
  ) {
    errors.push("UPSTASH_REDIS_REST_URL wajib menggunakan https:// di staging/production");
  }

  if (parsed.APP_ENV === "production") {
    if (!parsed.MIDTRANS_IS_PRODUCTION) {
      errors.push("MIDTRANS_IS_PRODUCTION wajib true di environment production");
    }
    if (!isCloudinaryConfigured(raw)) {
      errors.push(
        "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, dan CLOUDINARY_API_SECRET wajib diisi di production",
      );
    }
    if (!parsed.CRON_SECRET) {
      errors.push("CRON_SECRET wajib diisi di environment production");
    }
    if (parsed.EMAIL_PROVIDER === "resend" && (!parsed.EMAIL_API_KEY || !parsed.EMAIL_FROM)) {
      errors.push(
        "EMAIL_API_KEY dan EMAIL_FROM wajib diisi saat EMAIL_PROVIDER=resend di production",
      );
    }
    if (!hasRedisUrl || !hasRedisToken) {
      if (parsed.RATE_LIMIT_REQUIRE_REDIS) {
        errors.push(
          "UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN wajib diisi saat RATE_LIMIT_REQUIRE_REDIS=true di production",
        );
      } else {
        console.warn(
          "[env] UPSTASH_REDIS_REST_URL/TOKEN belum dikonfigurasi di production; rate limiter menggunakan memory store lokal (tidak disarankan untuk multi-instance).",
        );
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Konfigurasi environment production tidak valid: ${errors.join("; ")}`,
    );
  }
}

export function parseServerEnv(
  raw: Record<string, string | undefined>,
): ServerEnv {
  const schema = buildServerEnvSchema(raw.NODE_ENV);
  const result = schema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Konfigurasi environment server tidak valid: ${details}`);
  }
  if (raw.NODE_ENV === "production") {
    validateProductionEnv(result.data, raw);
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

export function isRedisRateLimitConfigured(
  raw: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(
    raw.UPSTASH_REDIS_REST_URL?.trim() &&
      raw.UPSTASH_REDIS_REST_TOKEN?.trim(),
  );
}
