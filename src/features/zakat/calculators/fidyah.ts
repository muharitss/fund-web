import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import { formatRupiah } from "@/lib/utils/format";
import type { FidyahKafaratCalculationInput } from "@/lib/validations/fidyah";
import { ceilDecimalToRupiah, multiplyDecimalByInt } from "./decimal-math";

export interface FidyahKafaratResult {
  type: "FIDYAH" | "KAFARAT";
  amount: number;
  unitAmount: number;
  quantity: number;
  explanation: string;
}

export type FidyahKafaratConfigParams = Pick<
  ActiveZakatConfig,
  "fidyahAmountPerDay" | "kafaratMealUnitAmount"
>;

export function calculateFidyahKafarat(
  input: FidyahKafaratCalculationInput,
  config: FidyahKafaratConfigParams,
): FidyahKafaratResult {
  if (input.type === "FIDYAH") {
    const unitAmount = ceilDecimalToRupiah(config.fidyahAmountPerDay);
    const amount = ceilDecimalToRupiah(
      multiplyDecimalByInt(config.fidyahAmountPerDay, input.days),
    );
    return {
      type: "FIDYAH",
      amount,
      unitAmount,
      quantity: input.days,
      explanation: `Fidyah untuk ${input.days} hari puasa sebesar ${formatRupiah(amount)} (${input.days} × ${formatRupiah(unitAmount)}/hari). Disalurkan khusus dalam bentuk pangan/santunan fakir miskin.`,
    };
  }

  const unitAmount = ceilDecimalToRupiah(config.kafaratMealUnitAmount);
  if (input.mode === "FIXED_AMOUNT") {
    const amount = input.fixedAmount ?? unitAmount * input.mealCount;
    return {
      type: "KAFARAT",
      amount,
      unitAmount,
      quantity: 1,
      explanation: `Kafarat sebesar ${formatRupiah(amount)} sesuai ketetapan lembaga. Disalurkan khusus untuk santunan/pangan fakir miskin.`,
    };
  }

  const amount = ceilDecimalToRupiah(
    multiplyDecimalByInt(config.kafaratMealUnitAmount, input.mealCount),
  );
  return {
    type: "KAFARAT",
    amount,
    unitAmount,
    quantity: input.mealCount,
    explanation: `Kafarat memberi makan ${input.mealCount} orang miskin sebesar ${formatRupiah(amount)} (${input.mealCount} × ${formatRupiah(unitAmount)}/porsi).`,
  };
}
