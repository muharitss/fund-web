export interface ParsedDecimal {
  intValue: bigint;
  scale: number;
}

/**
 * Parse string angka desimal non-negatif menjadi BigInt berskala.
 * Dipakai agar perhitungan zakat dan pembandingan nisab bebas galat Float.
 */
export function parseDecimalString(raw: string): ParsedDecimal {
  const cleaned = raw.trim();
  if (!/^\d+(?:\.\d+)?$/.test(cleaned)) {
    throw new Error(`Nilai desimal tidak valid: ${raw}`);
  }
  const [whole, frac = ""] = cleaned.split(".");
  return {
    intValue: BigInt(`${whole}${frac}`),
    scale: frac.length,
  };
}

/** Pembulatan ke atas ke Rupiah penuh (contoh: 100.01 -> 101). */
export function ceilDecimalToRupiah(raw: string): number {
  const { intValue, scale } = parseDecimalString(raw);
  if (scale === 0) return Number(intValue);
  const divisor = 10n ** BigInt(scale);
  const quot = intValue / divisor;
  const rem = intValue % divisor;
  return Number(rem > 0n ? quot + 1n : quot);
}

/**
 * Kalikan nominal integer Rupiah dengan tarif desimal (mis. "0.025")
 * lalu bulatkan ke atas ke Rupiah penuh.
 */
export function multiplyRupiahAndCeil(
  amountRupiah: number,
  rateDecimal: string,
): number {
  if (!Number.isInteger(amountRupiah) || amountRupiah <= 0) return 0;
  const { intValue: rateInt, scale } = parseDecimalString(rateDecimal);
  const product = BigInt(amountRupiah) * rateInt;
  if (scale === 0) return Number(product);
  const divisor = 10n ** BigInt(scale);
  const quot = product / divisor;
  const rem = product % divisor;
  return Number(rem > 0n ? quot + 1n : quot);
}

/** Kalikan angka desimal (mis. takaran beras "2.5") dengan integer jiwa. */
export function multiplyDecimalByInt(raw: string, count: number): string {
  const { intValue, scale } = parseDecimalString(raw);
  const product = intValue * BigInt(count);
  if (scale === 0) return product.toString();
  const str = product.toString().padStart(scale + 1, "0");
  const whole = str.slice(0, -scale);
  const frac = str.slice(-scale).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
}

/** Format angka desimal untuk tampilan Indonesia (contoh: "2.500" -> "2,5", "10" -> "10"). */
export function formatDecimalId(raw: string): string {
  const trimmed = raw.trim();
  const normalized = trimmed.includes(".")
    ? trimmed.replace(/\.?0+$/, "")
    : trimmed;
  return normalized.replace(".", ",");
}
