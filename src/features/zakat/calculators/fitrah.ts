import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import {
  ceilDecimalToRupiah,
  formatDecimalId,
  multiplyDecimalByInt,
} from "./decimal-math";

export type FitrahPaymentMode = "MONEY" | "RICE";

export interface FitrahZakatInput {
  personCount: number;
  paymentMode: FitrahPaymentMode;
}

export interface FitrahZakatResult {
  zakatType: "FITRAH";
  personCount: number;
  paymentMode: FitrahPaymentMode;
  amountPerPerson: number;
  riceKgPerPerson: string | null;
  riceKgTotal: string | null;
  hijriYear: number | null;
  isObligatory: boolean;
  zakatAmount: number;
  explanation: string;
}

/**
 * Hitung zakat fitrah berdasar jumlah jiwa dan nominal/takaran per jiwa dari config.
 * Pembulatan nilai uang: ke atas ke Rupiah penuh (`ceilDecimalToRupiah`).
 */
export function calculateFitrahZakat(
  input: FitrahZakatInput,
  config: Pick<
    ActiveZakatConfig,
    "fitrahAmountPerPerson" | "fitrahRiceKgPerPerson" | "hijriYear"
  >,
): FitrahZakatResult {
  const personCount = Math.max(1, Math.floor(input.personCount));
  const amountPerPerson = ceilDecimalToRupiah(config.fitrahAmountPerPerson);
  const zakatAmount = personCount * amountPerPerson;
  const riceKgTotal = config.fitrahRiceKgPerPerson
    ? multiplyDecimalByInt(config.fitrahRiceKgPerPerson, personCount)
    : null;
  const yearNote = config.hijriYear ? ` (${config.hijriYear} H)` : "";

  const explanation =
    input.paymentMode === "RICE" && riceKgTotal && config.fitrahRiceKgPerPerson
      ? `Zakat fitrah${yearNote} untuk ${personCount} jiwa setara ${formatDecimalId(riceKgTotal)} kg beras (${formatDecimalId(config.fitrahRiceKgPerPerson)} kg/jiwa) atau Rp ${zakatAmount.toLocaleString("id-ID")} jika ditunaikan dalam bentuk uang.`
      : `Zakat fitrah${yearNote} untuk ${personCount} jiwa sebesar ${personCount} × Rp ${amountPerPerson.toLocaleString("id-ID")} = Rp ${zakatAmount.toLocaleString("id-ID")}.`;

  return {
    zakatType: "FITRAH",
    personCount,
    paymentMode: input.paymentMode,
    amountPerPerson,
    riceKgPerPerson: config.fitrahRiceKgPerPerson,
    riceKgTotal,
    hijriYear: config.hijriYear,
    isObligatory: zakatAmount > 0,
    zakatAmount,
    explanation,
  };
}
