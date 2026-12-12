import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import {
  calculateFitrahZakat,
  type FitrahPaymentMode,
  type FitrahZakatInput,
  type FitrahZakatResult,
} from "./fitrah";
import {
  calculateIncomeZakat,
  type IncomePeriod,
  type IncomeZakatInput,
  type IncomeZakatResult,
} from "./income";
import {
  calculateMaalZakat,
  type MaalZakatInput,
  type MaalZakatResult,
} from "./maal";

export type ZakatCalculationInput =
  | ({ zakatType: "INCOME" } & IncomeZakatInput)
  | ({ zakatType: "MAAL" } & MaalZakatInput)
  | ({ zakatType: "FITRAH" } & FitrahZakatInput);

export type ZakatCalculationResult =
  | IncomeZakatResult
  | MaalZakatResult
  | FitrahZakatResult;

export function calculateZakat(
  input: ZakatCalculationInput,
  config: ActiveZakatConfig,
): ZakatCalculationResult {
  if (input.zakatType === "INCOME") {
    return calculateIncomeZakat(input, config);
  }
  if (input.zakatType === "MAAL") {
    return calculateMaalZakat(input, config);
  }
  return calculateFitrahZakat(input, config);
}

export {
  calculateFitrahZakat,
  calculateIncomeZakat,
  calculateMaalZakat,
  type FitrahZakatInput,
  type FitrahZakatResult,
  type FitrahPaymentMode,
  type IncomeZakatInput,
  type IncomeZakatResult,
  type IncomePeriod,
  type MaalZakatInput,
  type MaalZakatResult,
};
