import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import {
  ceilDecimalToRupiah,
  multiplyDecimalByInt,
  multiplyRupiahAndCeil,
} from "./decimal-math";

export type IncomePeriod = "MONTHLY" | "YEARLY";

export interface IncomeZakatInput {
  period: IncomePeriod;
  // Nilai mengikuti period (bulanan saat MONTHLY, tahunan saat YEARLY); nama field dipertahankan untuk kompatibilitas API/snapshot.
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
  config: Pick<ActiveZakatConfig, "nisabIncomeMonthly" | "rateIncome"> &
    Partial<Pick<ActiveZakatConfig, "nisabMaal">>,
): IncomeZakatResult {
  const grossAmount = input.monthlyIncome + input.otherMonthlyIncome;
  const deductionAmount = input.monthlyDebt;
  const netAmount = Math.max(0, grossAmount - deductionAmount);
  const nisabAmount =
    input.period === "YEARLY"
      ? config.nisabMaal
        ? ceilDecimalToRupiah(config.nisabMaal)
        : ceilDecimalToRupiah(multiplyDecimalByInt(config.nisabIncomeMonthly, 12))
      : ceilDecimalToRupiah(config.nisabIncomeMonthly);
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
