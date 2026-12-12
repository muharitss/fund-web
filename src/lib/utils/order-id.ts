import { randomBytes } from "node:crypto";

const BASE32_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const ORDER_ID_PATTERN = /^DON-\d{8}-[0-9A-HJKMNP-TV-Z]{10}$/;

function formatUtcDateYmd(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

/** Buat orderId unik berformat `DON-<yyyyMMdd>-<10 karakter base32>`. */
export function generateDonationOrderId(now: Date = new Date()): string {
  const bytes = randomBytes(10);
  let suffix = "";
  for (let i = 0; i < 10; i += 1) {
    // Alphabet berisi tepat 32 karakter sehingga bitmask `& 31` bebas modulo bias.
    suffix += BASE32_ALPHABET[(bytes[i] ?? 0) & 31];
  }
  return `DON-${formatUtcDateYmd(now)}-${suffix}`;
}

export function isValidDonationOrderId(value: string): boolean {
  return ORDER_ID_PATTERN.test(value);
}
