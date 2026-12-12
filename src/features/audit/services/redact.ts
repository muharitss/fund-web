import type { Prisma } from "@prisma/client";

const REDACTED_KEYS = new Set([
  "password",
  "passwordhash",
  "password_hash",
  "token",
  "snaptoken",
  "snap_token",
  "accesstoken",
  "access_token",
  "refreshtoken",
  "refresh_token",
  "idtoken",
  "id_token",
  "serverkey",
  "server_key",
  "apisecret",
  "api_secret",
  "signaturekey",
  "signature_key",
  "secret",
  "adminpassword",
]);

const ACCOUNT_NUMBER_KEYS = new Set([
  "accountnumber",
  "account_number",
  "bankaccountnumber",
]);

/** Samarkan nomor rekening sehingga hanya 4 digit terakhir yang terlihat. */
export function maskAccountNumber(value: string): string {
  const digits = value.replace(/\s+/g, "");
  if (digits.length <= 4) {
    return "••••";
  }
  return `•••• ${digits.slice(-4)}`;
}

function sanitizeNode(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 12) return "[TRUNCATED]";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  if (typeof value !== "object") return value;

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeNode(item, depth + 1));
  }

  const record = value as Record<string, unknown>;
  const cloned: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(record)) {
    const normalized = key.toLowerCase();
    if (REDACTED_KEYS.has(normalized)) {
      cloned[key] = "[REDACTED]";
      continue;
    }
    if (ACCOUNT_NUMBER_KEYS.has(normalized) && typeof entry === "string") {
      cloned[key] = maskAccountNumber(entry);
      continue;
    }
    cloned[key] = sanitizeNode(entry, depth + 1);
  }
  return cloned;
}

/** Redaksi field sensitif (password, token, serverKey, rekening) sebelum disimpan ke AuditLog. */
export function redactAuditPayload(
  value: unknown,
): Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined;
  return sanitizeNode(value) as Prisma.InputJsonValue;
}
