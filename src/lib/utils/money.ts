export type MoneyCentInput =
  | { toString(): string }
  | string
  | number
  | null
  | undefined;

/** Parse nominal Rupiah desimal (maks 2 digit desimal) ke satuan sen BigInt tanpa galat Float. */
export function toMoneyCents(raw: MoneyCentInput): bigint {
  if (raw === null || raw === undefined) return 0n;
  const trimmed = (typeof raw === "string" ? raw : String(raw)).trim();
  if (!trimmed) return 0n;
  const negative = trimmed.startsWith("-");
  const unsigned = trimmed.replace(/^[+-]/, "");
  const [intPart = "0", decPart = ""] = unsigned.split(".");
  const normalizedInt = intPart.replace(/\D/g, "") || "0";
  const normalizedDec = decPart.replace(/\D/g, "").padEnd(2, "0").slice(0, 2);
  const value = BigInt(`${normalizedInt}${normalizedDec}`);
  return negative ? -value : value;
}

/** Format satuan sen BigInt kembali menjadi string desimal Rupiah (tanpa `.00` jika bulat). */
export function formatMoneyCents(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const intPart = abs / 100n;
  const decPart = abs % 100n;
  const str =
    decPart === 0n
      ? intPart.toString()
      : `${intPart}.${decPart.toString().padStart(2, "0")}`;
  return negative ? `-${str}` : str;
}
