import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import { formatRupiah } from "@/lib/utils/format";
import { ceilDecimalToRupiah, multiplyRupiahAndCeil } from "./decimal-math";

export type InvestmentCalculationMode = "PORTFOLIO" | "DIVIDEND_PROFIT";

export interface InvestmentZakatInput {
  mode: InvestmentCalculationMode;
  portfolioOrProfitValue: number;
  debtDue: number;
  haulMet: boolean;
}

export interface InvestmentZakatResult {
  zakatType: "INVESTMENT";
  mode: InvestmentCalculationMode;
  netValue: number;
  nisabThreshold: number;
  isObligatory: boolean;
  zakatAmount: number;
  explanation: string;
}

export type InvestmentConfigParams = Pick<
  ActiveZakatConfig,
  "nisabMaal" | "rateMaal"
>;

export function calculateInvestmentZakat(
  input: InvestmentZakatInput,
  config: InvestmentConfigParams,
): InvestmentZakatResult {
  const netValue = Math.max(
    0,
    Math.max(0, input.portfolioOrProfitValue) - Math.max(0, input.debtDue),
  );
  const nisabThreshold = ceilDecimalToRupiah(config.nisabMaal);
  const isObligatory =
    input.haulMet && netValue >= nisabThreshold && netValue > 0;
  const zakatAmount = isObligatory
    ? multiplyRupiahAndCeil(netValue, config.rateMaal)
    : 0;

  const basisLabel =
    input.mode === "PORTFOLIO"
      ? "nilai portofolio syariah"
      : "dividen/keuntungan investasi bersih";

  let explanation: string;
  if (!input.haulMet) {
    explanation = `Zakat investasi belum wajib karena belum mencapai haul 1 tahun. Nilai bersih (${basisLabel}) saat ini ${formatRupiah(netValue)} (nisab ${formatRupiah(nisabThreshold)}).`;
  } else if (netValue < nisabThreshold) {
    explanation = `Belum wajib zakat karena ${basisLabel} bersih (${formatRupiah(netValue)}) berada di bawah nisab (${formatRupiah(nisabThreshold)}).`;
  } else {
    explanation = `Nilai bersih ${basisLabel} (${formatRupiah(netValue)}) memenuhi nisab ${formatRupiah(nisabThreshold)} dan haul. Zakat investasi terhitung sebesar ${formatRupiah(zakatAmount)}.`;
  }

  return {
    zakatType: "INVESTMENT",
    mode: input.mode,
    netValue,
    nisabThreshold,
    isObligatory,
    zakatAmount,
    explanation,
  };
}
