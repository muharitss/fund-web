import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import { ceilDecimalToRupiah, multiplyRupiahAndCeil } from "./decimal-math";

export type IncomePeriod = "MONTHLY" | "YEARLY";

export interface IncomeZakatInput {
  period: IncomePeriod;
  monthlyIncome: number;
  otherMonthlyIncome: number;
  monthlyDebt: number;
}

export interface IncomeZakatResult {
  zakatType: "INCOME";
  period: IncomePeriod;
  grossAmount: number;
  deductionAmount: number;
  netAmount: number;
  nisabAmount: number;
  rate: string;
  isObligatory: boolean;
  zakatAmount: number;
  explanation: string;
}

/**
 * Hitung zakat penghasilan berbasis nilai nisab dan tarif dari konfigurasi aktif.
 * Pembulatan zakat: ke atas ke Rupiah penuh (`multiplyRupiahAndCeil`).
 */
export function calculateIncomeZakat(
  input: IncomeZakatInput,
  config: Pick<ActiveZakatConfig, "nisabIncomeMonthly" | "rateIncome">,
): IncomeZakatResult {
  const multiplier = input.period === "YEARLY" ? 12 : 1;
  const grossAmount =
    (input.monthlyIncome + input.otherMonthlyIncome) * multiplier;
  const deductionAmount = input.monthlyDebt * multiplier;
  const netAmount = Math.max(0, grossAmount - deductionAmount);
  const monthlyNisab = ceilDecimalToRupiah(config.nisabIncomeMonthly);
  const nisabAmount = monthlyNisab * multiplier;
  const isObligatory = netAmount > 0 && netAmount >= nisabAmount;
  const zakatAmount = isObligatory
    ? multiplyRupiahAndCeil(netAmount, config.rateIncome)
    : 0;

  const periodLabel = input.period === "YEARLY" ? "per tahun" : "per bulan";
  const ratePercent = (Number(config.rateIncome) * 100)
    .toFixed(2)
    .replace(/\.?0+$/, "");

  const explanation = isObligatory
    ? `Penghasilan bersih ${periodLabel} sebesar Rp ${netAmount.toLocaleString("id-ID")} telah mencapai nisab (Rp ${nisabAmount.toLocaleString("id-ID")}). Zakat dihitung ${ratePercent}% dari penghasilan bersih (dibulatkan ke atas ke Rupiah penuh).`
    : `Penghasilan bersih ${periodLabel} sebesar Rp ${netAmount.toLocaleString("id-ID")} belum mencapai nisab (Rp ${nisabAmount.toLocaleString("id-ID")}), sehingga belum wajib zakat penghasilan.`;

  return {
    zakatType: "INCOME",
    period: input.period,
    grossAmount,
    deductionAmount,
    netAmount,
    nisabAmount,
    rate: config.rateIncome,
    isObligatory,
    zakatAmount,
    explanation,
  };
}
