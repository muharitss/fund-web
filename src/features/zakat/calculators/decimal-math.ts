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

function alignScales(aRaw: string, bRaw: string): {
  a: bigint;
  b: bigint;
  scale: number;
} {
  const aParsed = parseDecimalString(aRaw);
  const bParsed = parseDecimalString(bRaw);
  const scale = Math.max(aParsed.scale, bParsed.scale);
  return {
    a: aParsed.intValue * 10n ** BigInt(scale - aParsed.scale),
    b: bParsed.intValue * 10n ** BigInt(scale - bParsed.scale),
    scale,
  };
}

function formatScaledBigInt(value: bigint, scale: number): string {
  if (scale === 0) return value.toString();
  const str = value.toString().padStart(scale + 1, "0");
  const whole = str.slice(0, -scale);
  const frac = str.slice(-scale).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
}

/** Konversi angka JS non-negatif ke string desimal aman tanpa notasi ilmiah. */
export function numberToDecimalString(value: number, maxFractionDigits = 4): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  return value.toFixed(maxFractionDigits).replace(/\.?0+$/, "") || "0";
}

/** Bandingkan dua desimal non-negatif (-1 jika a < b, 0 jika sama, 1 jika a > b). */
export function compareDecimals(aRaw: string, bRaw: string): -1 | 0 | 1 {
  const { a, b } = alignScales(aRaw, bRaw);
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/** Kurangi dua desimal non-negatif; hasil minimal "0". */
export function subtractDecimalsNonNegative(aRaw: string, bRaw: string): string {
  const { a, b, scale } = alignScales(aRaw, bRaw);
  if (a <= b) return "0";
  return formatScaledBigInt(a - b, scale);
}

/** Kalikan dua angka desimal non-negatif menjadi string desimal eksak. */
export function multiplyDecimals(aRaw: string, bRaw: string): string {
  const aParsed = parseDecimalString(aRaw);
  const bParsed = parseDecimalString(bRaw);
  const product = aParsed.intValue * bParsed.intValue;
  return formatScaledBigInt(product, aParsed.scale + bParsed.scale);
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
  return formatScaledBigInt(product, scale);
}

/** Format angka desimal untuk tampilan Indonesia (contoh: "2.500" -> "2,5", "10" -> "10"). */
export function formatDecimalId(raw: string): string {
  const trimmed = raw.trim();
  const normalized = trimmed.includes(".")
    ? trimmed.replace(/\.?0+$/, "")
    : trimmed;
  return normalized.replace(".", ",");
}
