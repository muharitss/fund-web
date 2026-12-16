import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import {
  calculateAgricultureZakat,
  type AgricultureInputMode,
  type AgricultureIrrigationType,
  type AgricultureZakatInput,
  type AgricultureZakatResult,
} from "./agriculture";
import {
  calculateFitrahZakat,
  type FitrahPaymentMode,
  type FitrahZakatInput,
  type FitrahZakatResult,
} from "./fitrah";
import {
  calculateGoldSilverZakat,
  type GoldSilverZakatInput,
  type GoldSilverZakatResult,
  type MetalType,
} from "./gold-silver";
import {
  calculateIncomeZakat,
  type IncomePeriod,
  type IncomeZakatInput,
  type IncomeZakatResult,
} from "./income";
import {
  calculateInvestmentZakat,
  type InvestmentCalculationMode,
  type InvestmentZakatInput,
  type InvestmentZakatResult,
} from "./investment";
import {
  calculateMaalZakat,
  type MaalZakatInput,
  type MaalZakatResult,
} from "./maal";
import {
  calculateTradeZakat,
  type TradeZakatInput,
  type TradeZakatResult,
} from "./trade";

export type ZakatCalculationInput =
  | ({ zakatType: "INCOME" } & IncomeZakatInput)
  | ({ zakatType: "MAAL" } & MaalZakatInput)
  | ({ zakatType: "FITRAH" } & FitrahZakatInput)
  | ({ zakatType: "GOLD_SILVER" } & GoldSilverZakatInput)
  | ({ zakatType: "TRADE" } & TradeZakatInput)
  | ({ zakatType: "INVESTMENT" } & InvestmentZakatInput)
  | ({ zakatType: "AGRICULTURE" } & AgricultureZakatInput);

export type ZakatCalculationResult =
  | IncomeZakatResult
  | MaalZakatResult
  | FitrahZakatResult
  | GoldSilverZakatResult
  | TradeZakatResult
  | InvestmentZakatResult
  | AgricultureZakatResult;

export function calculateZakat(
  input: ZakatCalculationInput,
  config: ActiveZakatConfig,
): ZakatCalculationResult {
  switch (input.zakatType) {
    case "INCOME":
      return calculateIncomeZakat(input, config);
    case "MAAL":
      return calculateMaalZakat(input, config);
    case "FITRAH":
      return calculateFitrahZakat(input, config);
    case "GOLD_SILVER":
      return calculateGoldSilverZakat(input, config);
    case "TRADE":
      return calculateTradeZakat(input, config);
    case "INVESTMENT":
      return calculateInvestmentZakat(input, config);
    case "AGRICULTURE":
      return calculateAgricultureZakat(input, config);
  }
}

export {
  calculateAgricultureZakat,
  calculateFitrahZakat,
  calculateGoldSilverZakat,
  calculateIncomeZakat,
  calculateInvestmentZakat,
  calculateMaalZakat,
  calculateTradeZakat,
  type AgricultureInputMode,
  type AgricultureIrrigationType,
  type AgricultureZakatInput,
  type AgricultureZakatResult,
  type FitrahPaymentMode,
  type FitrahZakatInput,
  type FitrahZakatResult,
  type GoldSilverZakatInput,
  type GoldSilverZakatResult,
  type IncomePeriod,
  type IncomeZakatInput,
  type IncomeZakatResult,
  type InvestmentCalculationMode,
  type InvestmentZakatInput,
  type InvestmentZakatResult,
  type MaalZakatInput,
  type MaalZakatResult,
  type MetalType,
  type TradeZakatInput,
  type TradeZakatResult,
};
