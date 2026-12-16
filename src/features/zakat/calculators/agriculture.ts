import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import { formatRupiah } from "@/lib/utils/format";
import {
  ceilDecimalToRupiah,
  compareDecimals,
  formatDecimalId,
  multiplyDecimals,
  multiplyRupiahAndCeil,
  numberToDecimalString,
} from "./decimal-math";

export type AgricultureInputMode = "KG" | "RUPIAH";
export type AgricultureIrrigationType = "RAIN_FED" | "IRRIGATED";

export interface AgricultureZakatInput {
  inputMode: AgricultureInputMode;
  harvestKg: number;
  harvestValueRupiah: number;
  irrigationType: AgricultureIrrigationType;
}

export interface AgricultureZakatResult {
  zakatType: "AGRICULTURE";
  inputMode: AgricultureInputMode;
  irrigationType: AgricultureIrrigationType;
  rateUsed: string;
  nisabKg: string;
  nisabValueRupiah: number;
  zakatKg: string | null;
  isObligatory: boolean;
  zakatAmount: number;
  explanation: string;
}

export type AgricultureConfigParams = Pick<
  ActiveZakatConfig,
  | "nisabAgricultureKg"
  | "agricultureCommodityPricePerKg"
  | "rateAgricultureRain"
  | "rateAgricultureIrrigated"
>;

export function calculateAgricultureZakat(
  input: AgricultureZakatInput,
  config: AgricultureConfigParams,
): AgricultureZakatResult {
  const rateUsed =
    input.irrigationType === "RAIN_FED"
      ? config.rateAgricultureRain
      : config.rateAgricultureIrrigated;
  const ratePercent = formatDecimalId(multiplyDecimals(rateUsed, "100"));
  const nisabKg = config.nisabAgricultureKg;
  const nisabValueRupiah = ceilDecimalToRupiah(
    multiplyDecimals(nisabKg, config.agricultureCommodityPricePerKg),
  );

  if (input.inputMode === "KG") {
    const harvestKgStr = numberToDecimalString(input.harvestKg, 3);
    const isObligatory =
      compareDecimals(harvestKgStr, nisabKg) >= 0 &&
      compareDecimals(harvestKgStr, "0") > 0;
    const zakatKg = isObligatory ? multiplyDecimals(harvestKgStr, rateUsed) : null;
    const grossRupiahDecimal = multiplyDecimals(
      harvestKgStr,
      config.agricultureCommodityPricePerKg,
    );
    const zakatAmount = isObligatory
      ? ceilDecimalToRupiah(multiplyDecimals(grossRupiahDecimal, rateUsed))
      : 0;

    const explanation = isObligatory
      ? `Hasil panen ${formatDecimalId(harvestKgStr)} kg memenuhi nisab ${formatDecimalId(nisabKg)} kg. Dengan tarif ${ratePercent}%, zakat pertanian sebesar ${formatDecimalId(zakatKg ?? "0")} kg (setara ${formatRupiah(zakatAmount)}).`
      : `Belum wajib zakat karena hasil panen (${formatDecimalId(harvestKgStr)} kg) di bawah nisab ${formatDecimalId(nisabKg)} kg.`;

    return {
      zakatType: "AGRICULTURE",
      inputMode: "KG",
      irrigationType: input.irrigationType,
      rateUsed,
      nisabKg,
      nisabValueRupiah,
      zakatKg,
      isObligatory,
      zakatAmount,
      explanation,
    };
  }

  const harvestValue = Math.max(0, input.harvestValueRupiah);
  const isObligatory = harvestValue >= nisabValueRupiah && harvestValue > 0;
  const zakatAmount = isObligatory
    ? multiplyRupiahAndCeil(harvestValue, rateUsed)
    : 0;

  const explanation = isObligatory
    ? `Nilai panen bersih (${formatRupiah(harvestValue)}) memenuhi batas nisab ${formatRupiah(nisabValueRupiah)} (${formatDecimalId(nisabKg)} kg). Dengan tarif ${ratePercent}%, zakat pertanian sebesar ${formatRupiah(zakatAmount)}.`
    : `Belum wajib zakat karena nilai panen (${formatRupiah(harvestValue)}) di bawah nisab setara ${formatRupiah(nisabValueRupiah)} (${formatDecimalId(nisabKg)} kg).`;

  return {
    zakatType: "AGRICULTURE",
    inputMode: "RUPIAH",
    irrigationType: input.irrigationType,
    rateUsed,
    nisabKg,
    nisabValueRupiah,
    zakatKg: null,
    isObligatory,
    zakatAmount,
    explanation,
  };
}
