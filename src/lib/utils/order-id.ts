import { randomBytes } from "node:crypto";

const BASE32_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const DONATION_ORDER_ID_PATTERN = /^DON-\d{8}-[0-9A-HJKMNP-TV-Z]{10}$/;
const ZAKAT_ORDER_ID_PATTERN = /^ZKT-\d{8}-[0-9A-HJKMNP-TV-Z]{10}$/;
const FIDYAH_ORDER_ID_PATTERN = /^FDY-\d{8}-[0-9A-HJKMNP-TV-Z]{10}$/;

function formatUtcDateYmd(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

function generatePrefixedOrderId(
  prefix: "DON" | "ZKT" | "FDY",
  now: Date,
): string {
  const bytes = randomBytes(10);
  let suffix = "";
  for (let i = 0; i < 10; i += 1) {
    // Alphabet berisi tepat 32 karakter sehingga bitmask `& 31` bebas modulo bias.
    suffix += BASE32_ALPHABET[(bytes[i] ?? 0) & 31];
  }
  return `${prefix}-${formatUtcDateYmd(now)}-${suffix}`;
}

/** Buat orderId unik berformat `DON-<yyyyMMdd>-<10 karakter base32>`. */
export function generateDonationOrderId(now: Date = new Date()): string {
  return generatePrefixedOrderId("DON", now);
}

/** Buat orderId unik berformat `ZKT-<yyyyMMdd>-<10 karakter base32>`. */
export function generateZakatOrderId(now: Date = new Date()): string {
  return generatePrefixedOrderId("ZKT", now);
}

/** Buat orderId unik berformat `FDY-<yyyyMMdd>-<10 karakter base32>`. */
export function generateFidyahOrderId(now: Date = new Date()): string {
  return generatePrefixedOrderId("FDY", now);
}

export function isValidDonationOrderId(value: string): boolean {
  return DONATION_ORDER_ID_PATTERN.test(value);
}

export function isValidZakatOrderId(value: string): boolean {
  return ZAKAT_ORDER_ID_PATTERN.test(value);
}

export function isValidFidyahOrderId(value: string): boolean {
  return FIDYAH_ORDER_ID_PATTERN.test(value);
}
