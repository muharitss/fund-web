import { createHmac, timingSafeEqual } from "crypto";

function getSigningSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET wajib diisi untuk verifikasi token");
  }
  // shortcut: fallback lokal dev/test saat AUTH_SECRET belum diisi di test unit.
  return "dev-only-hmac-fallback-secret-do-not-use-in-prod";
}

export function signPayloadToken<T extends { exp: number }>(
  purpose: string,
  payload: T,
): string {
  const encoded = Buffer.from(
    JSON.stringify({ purpose, ...payload }),
    "utf8",
  ).toString("base64url");
  const sig = createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyPayloadToken<T extends { exp: number }>(
  purpose: string,
  token: string,
  nowMs: number = Date.now(),
): T | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as T & { purpose?: string };
    if (parsed.purpose !== purpose) return null;
    if (typeof parsed.exp !== "number" || parsed.exp <= nowMs) return null;
    return parsed;
  } catch {
    return null;
  }
}
