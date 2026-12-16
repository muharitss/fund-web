import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import { formatRupiah } from "@/lib/utils/format";
import {
  ceilDecimalToRupiah,
  compareDecimals,
  formatDecimalId,
  multiplyDecimals,
  numberToDecimalString,
  subtractDecimalsNonNegative,
} from "./decimal-math";

export type MetalType = "GOLD" | "SILVER";

export interface GoldSilverZakatInput {
  metalType: MetalType;
  grossGrams: number;
  wornJewelryGrams: number;
  haulMet: boolean;
}

export interface GoldSilverZakatResult {
  zakatType: "GOLD_SILVER";
  metalType: MetalType;
  netGrams: string;
  nisabGrams: string;
  estimatedAssetValue: number;
  isObligatory: boolean;
  zakatAmount: number;
  explanation: string;
}

export type GoldSilverConfigParams = Pick<
  ActiveZakatConfig,
  | "goldPricePerGram"
  | "silverPricePerGram"
  | "nisabGoldGrams"
  | "nisabSilverGrams"
  | "rateMaal"
>;

export function calculateGoldSilverZakat(
  input: GoldSilverZakatInput,
  config: GoldSilverConfigParams,
): GoldSilverZakatResult {
  const grossStr = numberToDecimalString(input.grossGrams, 4);
  const wornStr = numberToDecimalString(input.wornJewelryGrams, 4);
  const netGrams = subtractDecimalsNonNegative(grossStr, wornStr);

  const isGold = input.metalType === "GOLD";
  const nisabGrams = isGold ? config.nisabGoldGrams : config.nisabSilverGrams;
  const pricePerGram = isGold
    ? config.goldPricePerGram
    : config.silverPricePerGram;
  const metalLabel = isGold ? "emas" : "perak";

  const grossValueDecimal = multiplyDecimals(netGrams, pricePerGram);
  const estimatedAssetValue = ceilDecimalToRupiah(grossValueDecimal);
  const reachesNisab =
    compareDecimals(netGrams, nisabGrams) >= 0 &&
    compareDecimals(netGrams, "0") > 0;
  const isObligatory = input.haulMet && reachesNisab;
  const zakatAmount = isObligatory
    ? ceilDecimalToRupiah(multiplyDecimals(grossValueDecimal, config.rateMaal))
    : 0;

  let explanation: string;
  if (!input.haulMet) {
    explanation = `Zakat ${metalLabel} belum wajib karena kepemilikan belum mencapai haul (1 tahun Hijriah). Berat bersih Anda ${formatDecimalId(netGrams)} g (nisab ${formatDecimalId(nisabGrams)} g).`;
  } else if (!reachesNisab) {
    explanation = `Belum wajib zakat karena berat bersih ${metalLabel} (${formatDecimalId(netGrams)} g) masih di bawah nisab ${formatDecimalId(nisabGrams)} g.`;
  } else {
    explanation = `Berat bersih ${metalLabel} ${formatDecimalId(netGrams)} g (nilai ${formatRupiah(estimatedAssetValue)}) memenuhi nisab ${formatDecimalId(nisabGrams)} g dan haul. Zakat terhitung sebesar ${formatRupiah(zakatAmount)}.`;
  }

  return {
    zakatType: "GOLD_SILVER",
    metalType: input.metalType,
    netGrams,
    nisabGrams,
    estimatedAssetValue,
    isObligatory,
    zakatAmount,
    explanation,
  };
}
