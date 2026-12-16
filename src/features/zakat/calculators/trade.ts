import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import { formatRupiah } from "@/lib/utils/format";
import { ceilDecimalToRupiah, multiplyRupiahAndCeil } from "./decimal-math";

export interface TradeZakatInput {
  workingCapital: number;
  businessCash: number;
  receivables: number;
  shortTermDebt: number;
  haulMet: boolean;
}

export interface TradeZakatResult {
  zakatType: "TRADE";
  grossAssets: number;
  netAssets: number;
  nisabThreshold: number;
  isObligatory: boolean;
  zakatAmount: number;
  explanation: string;
}

export type TradeConfigParams = Pick<ActiveZakatConfig, "nisabMaal" | "rateMaal">;

export function calculateTradeZakat(
  input: TradeZakatInput,
  config: TradeConfigParams,
): TradeZakatResult {
  const grossAssets =
    Math.max(0, input.workingCapital) +
    Math.max(0, input.businessCash) +
    Math.max(0, input.receivables);
  const netAssets = Math.max(0, grossAssets - Math.max(0, input.shortTermDebt));
  const nisabThreshold = ceilDecimalToRupiah(config.nisabMaal);
  const isObligatory =
    input.haulMet && netAssets >= nisabThreshold && netAssets > 0;
  const zakatAmount = isObligatory
    ? multiplyRupiahAndCeil(netAssets, config.rateMaal)
    : 0;

  let explanation: string;
  if (!input.haulMet) {
    explanation = `Zakat perdagangan belum wajib karena belum mencapai haul 1 tahun usaha. Aset bersih usaha Anda ${formatRupiah(netAssets)} (nisab ${formatRupiah(nisabThreshold)}).`;
  } else if (netAssets < nisabThreshold) {
    explanation = `Belum wajib zakat karena aset bersih usaha (${formatRupiah(netAssets)}) masih di bawah nisab (${formatRupiah(nisabThreshold)}).`;
  } else {
    explanation = `Aset bersih usaha (${formatRupiah(netAssets)}) mencapai nisab ${formatRupiah(nisabThreshold)} dan haul terpenuhi. Zakat perdagangan terhitung sebesar ${formatRupiah(zakatAmount)}.`;
  }

  return {
    zakatType: "TRADE",
    grossAssets,
    netAssets,
    nisabThreshold,
    isObligatory,
    zakatAmount,
    explanation,
  };
}
