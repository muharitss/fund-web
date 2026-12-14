import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import { ceilDecimalToRupiah, multiplyRupiahAndCeil } from "./decimal-math";

export interface MaalZakatInput {
  savings: number;
  goldSilver: number;
  investments: number;
  receivables: number;
  businessAssets: number;
  debtDue: number;
  haulMet: boolean;
}

export interface MaalZakatResult {
  zakatType: "MAAL";
  totalAssets: number;
  debtDue: number;
  netAssets: number;
  nisabAmount: number;
  haulMet: boolean;
  rate: string;
  isObligatory: boolean;
  zakatAmount: number;
  explanation: string;
}

/**
 * Hitung zakat maal dari aset bersih dikurangi utang jatuh tempo.
 * Wajib zakat bila harta bersih >= nisab maal DAN sudah mencapai haul (1 tahun).
 * Pembulatan zakat: ke atas ke Rupiah penuh (`multiplyRupiahAndCeil`).
 */
export function calculateMaalZakat(
  input: MaalZakatInput,
  config: Pick<ActiveZakatConfig, "nisabMaal" | "rateMaal">,
): MaalZakatResult {
  const totalAssets =
    input.savings +
    input.goldSilver +
    input.investments +
    input.receivables +
    input.businessAssets;
  const netAssets = Math.max(0, totalAssets - input.debtDue);
  const nisabAmount = ceilDecimalToRupiah(config.nisabMaal);
  const meetsNisab = netAssets > 0 && netAssets >= nisabAmount;
  const isObligatory = meetsNisab && input.haulMet;
  const zakatAmount = isObligatory
    ? multiplyRupiahAndCeil(netAssets, config.rateMaal)
    : 0;

  const ratePercent = (Number(config.rateMaal) * 100)
    .toFixed(2)
    .replace(/\.?0+$/, "");

  let explanation: string;
  if (!input.haulMet) {
    explanation = meetsNisab
      ? `Harta bersih sebesar Rp ${netAssets.toLocaleString("id-ID")} telah mencapai nisab maal (Rp ${nisabAmount.toLocaleString("id-ID")}), tetapi belum wajib zakat maal karena belum memenuhi syarat kepemilikan 1 tahun (haul).`
      : `Harta bersih sebesar Rp ${netAssets.toLocaleString("id-ID")} belum mencapai nisab maal (Rp ${nisabAmount.toLocaleString("id-ID")}) dan belum dikonfirmasi memenuhi kepemilikan 1 tahun (haul).`;
  } else if (!meetsNisab) {
    explanation = `Harta bersih sebesar Rp ${netAssets.toLocaleString("id-ID")} belum mencapai nisab maal (Rp ${nisabAmount.toLocaleString("id-ID")}).`;
  } else {
    explanation = `Harta bersih sebesar Rp ${netAssets.toLocaleString("id-ID")} telah mencapai nisab maal (Rp ${nisabAmount.toLocaleString("id-ID")}) dan memenuhi haul. Zakat dihitung ${ratePercent}% dari harta bersih (dibulatkan ke atas ke Rupiah penuh).`;
  }

  return {
    zakatType: "MAAL",
    totalAssets,
    debtDue: input.debtDue,
    netAssets,
    nisabAmount,
    haulMet: input.haulMet,
    rate: config.rateMaal,
    isObligatory,
    zakatAmount,
    explanation,
  };
}
