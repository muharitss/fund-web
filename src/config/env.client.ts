import { z } from "zod";

const optionalNonEmpty = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().min(1).optional(),
);

const clientEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z
    .string()
    .trim()
    .url("NEXT_PUBLIC_APP_URL harus berupa URL valid"),
  NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: optionalNonEmpty,
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

export function parseClientEnv(
  raw: Record<string, string | undefined>,
): ClientEnv {
  const result = clientEnvSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Konfigurasi environment client tidak valid: ${details}`);
  }
  return result.data;
}

export function getClientEnv(): ClientEnv {
  return parseClientEnv({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_MIDTRANS_CLIENT_KEY:
      process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY,
  });
}
