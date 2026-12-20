"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Calculator, CheckCircle2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DONATION_MAX_AMOUNT } from "@/config/donation";
import { ZAKAT_DISCLAIMER, ZAKAT_TAB_SHORT_LABELS } from "@/config/zakat";
import {
  calculateZakat,
  type AgricultureInputMode,
  type AgricultureIrrigationType,
  type FitrahPaymentMode,
  type IncomePeriod,
  type InvestmentCalculationMode,
  type MetalType,
  type ZakatCalculationInput,
} from "@/features/zakat/calculators";
import { formatDecimalId } from "@/features/zakat/calculators/decimal-math";
import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { AgricultureTab } from "./agriculture-tab";
import { FidyahTab } from "./fidyah-tab";
import { FitrahTab } from "./fitrah-tab";
import { GoldSilverTab } from "./gold-silver-tab";
import { IncomeTab } from "./income-tab";
import { InvestmentTab } from "./investment-tab";
import { MaalTab } from "./maal-tab";
import { TradeTab } from "./trade-tab";
import { ZakatCheckoutSheet } from "./zakat-checkout-sheet";

export type ZakatCalculatorTabId =
  | "INCOME"
  | "MAAL"
  | "FITRAH"
  | "GOLD_SILVER"
  | "TRADE"
  | "INVESTMENT"
  | "AGRICULTURE"
  | "FIDYAH";

const ZAKAT_TABS: Array<{ id: ZakatCalculatorTabId; label: string }> = [
  ...(
    [
      "INCOME",
      "MAAL",
      "FITRAH",
      "GOLD_SILVER",
      "TRADE",
      "INVESTMENT",
      "AGRICULTURE",
    ] as const
  ).map((id) => ({ id, label: ZAKAT_TAB_SHORT_LABELS[id] })),
  { id: "FIDYAH", label: "Fidyah & Kafarat" },
];

export interface ZakatCalculatorProps {
  config: ActiveZakatConfig;
  initialTab?: ZakatCalculatorTabId;
  initialUser?: { name: string | null; email: string | null } | null;
  midtransClientKey?: string;
  midtransIsProduction: boolean;
}

export function ZakatCalculator({
  config,
  initialTab = "INCOME",
  initialUser,
  midtransClientKey,
  midtransIsProduction,
}: ZakatCalculatorProps) {
  const [activeTab, setActiveTab] = useState<ZakatCalculatorTabId>(initialTab);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const [incomePeriod, setIncomePeriod] = useState<IncomePeriod>("MONTHLY");
  const [monthlyIncome, setMonthlyIncome] = useState(0);
  const [otherMonthlyIncome, setOtherMonthlyIncome] = useState(0);
  const [monthlyDebt, setMonthlyDebt] = useState(0);

  const [maalState, setMaalState] = useState({
    savings: 0,
    goldSilver: 0,
    investments: 0,
    receivables: 0,
    businessAssets: 0,
    debtDue: 0,
    haulMet: false,
  });

  const [personCount, setPersonCount] = useState(1);
  const [paymentMode, setPaymentMode] = useState<FitrahPaymentMode>("MONEY");

  const [metalType, setMetalType] = useState<MetalType>("GOLD");
  const [grossGrams, setGrossGrams] = useState(0);
  const [wornJewelryGrams, setWornJewelryGrams] = useState(0);
  const [goldHaulMet, setGoldHaulMet] = useState(false);

  const [tradeState, setTradeState] = useState({
    workingCapital: 0,
    businessCash: 0,
    receivables: 0,
    shortTermDebt: 0,
    haulMet: false,
  });

  const [investmentMode, setInvestmentMode] =
    useState<InvestmentCalculationMode>("PORTFOLIO");
  const [portfolioOrProfitValue, setPortfolioOrProfitValue] = useState(0);
  const [investmentDebtDue, setInvestmentDebtDue] = useState(0);
  const [investmentHaulMet, setInvestmentHaulMet] = useState(false);

  const [agricultureInputMode, setAgricultureInputMode] =
    useState<AgricultureInputMode>("KG");
  const [harvestKg, setHarvestKg] = useState(0);
  const [harvestValueRupiah, setHarvestValueRupiah] = useState(0);
  const [irrigationType, setIrrigationType] =
    useState<AgricultureIrrigationType>("RAIN_FED");

  const calculationInput: ZakatCalculationInput = useMemo(() => {
    switch (activeTab) {
      case "FIDYAH":
      case "INCOME":
        return {
          zakatType: "INCOME",
          period: incomePeriod,
          monthlyIncome,
          otherMonthlyIncome,
          monthlyDebt,
        };
      case "MAAL":
        return { zakatType: "MAAL", ...maalState };
      case "FITRAH":
        return { zakatType: "FITRAH", personCount, paymentMode };
      case "GOLD_SILVER":
        return {
          zakatType: "GOLD_SILVER",
          metalType,
          grossGrams,
          wornJewelryGrams,
          haulMet: goldHaulMet,
        };
      case "TRADE":
        return { zakatType: "TRADE", ...tradeState };
      case "INVESTMENT":
        return {
          zakatType: "INVESTMENT",
          mode: investmentMode,
          portfolioOrProfitValue,
          debtDue: investmentDebtDue,
          haulMet: investmentHaulMet,
        };
      case "AGRICULTURE":
        return {
          zakatType: "AGRICULTURE",
          inputMode: agricultureInputMode,
          harvestKg,
          harvestValueRupiah,
          irrigationType,
        };
    }
  }, [
    activeTab,
    incomePeriod,
    monthlyIncome,
    otherMonthlyIncome,
    monthlyDebt,
    maalState,
    personCount,
    paymentMode,
    metalType,
    grossGrams,
    wornJewelryGrams,
    goldHaulMet,
    tradeState,
    investmentMode,
    portfolioOrProfitValue,
    investmentDebtDue,
    investmentHaulMet,
    agricultureInputMode,
    harvestKg,
    harvestValueRupiah,
    irrigationType,
  ]);

  const result = useMemo(
    () => calculateZakat(calculationInput, config),
    [calculationInput, config],
  );

  const isObligatory = result.isObligatory && result.zakatAmount > 0;
  const exceedsOnlineMax = result.zakatAmount > DONATION_MAX_AMOUNT;
  const canPay = isObligatory && !exceedsOnlineMax;

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Jenis Zakat dan Fidyah"
        className="flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {ZAKAT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "min-h-11 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors",
              activeTab === tab.id
                ? "border-primary bg-primary text-white shadow-xs"
                : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "FIDYAH" ? (
        <FidyahTab
          config={config}
          initialUser={initialUser}
          midtransClientKey={midtransClientKey}
          midtransIsProduction={midtransIsProduction}
        />
      ) : (
        <>
          <Card className="space-y-4">
        {activeTab === "INCOME" && (
          <IncomeTab
            period={incomePeriod}
            monthlyIncome={monthlyIncome}
            otherMonthlyIncome={otherMonthlyIncome}
            monthlyDebt={monthlyDebt}
            onPeriodChange={setIncomePeriod}
            onMonthlyIncomeChange={setMonthlyIncome}
            onOtherMonthlyIncomeChange={setOtherMonthlyIncome}
            onMonthlyDebtChange={setMonthlyDebt}
          />
        )}
        {activeTab === "MAAL" && (
          <MaalTab
            {...maalState}
            onChange={(field, value) =>
              setMaalState((prev) => ({ ...prev, [field]: value }))
            }
            onHaulMetChange={(haulMet) =>
              setMaalState((prev) => ({ ...prev, haulMet }))
            }
          />
        )}
        {activeTab === "FITRAH" && (
          <FitrahTab
            personCount={personCount}
            paymentMode={paymentMode}
            riceKgPerPerson={config.fitrahRiceKgPerPerson}
            hijriYear={config.hijriYear}
            onPersonCountChange={setPersonCount}
            onPaymentModeChange={setPaymentMode}
          />
        )}
        {activeTab === "GOLD_SILVER" && (
          <GoldSilverTab
            metalType={metalType}
            grossGrams={grossGrams}
            wornJewelryGrams={wornJewelryGrams}
            haulMet={goldHaulMet}
            onMetalTypeChange={setMetalType}
            onGrossGramsChange={setGrossGrams}
            onWornJewelryGramsChange={setWornJewelryGrams}
            onHaulMetChange={setGoldHaulMet}
          />
        )}
        {activeTab === "TRADE" && (
          <TradeTab
            {...tradeState}
            onChange={(field, value) =>
              setTradeState((prev) => ({ ...prev, [field]: value }))
            }
            onHaulMetChange={(haulMet) =>
              setTradeState((prev) => ({ ...prev, haulMet }))
            }
          />
        )}
        {activeTab === "INVESTMENT" && (
          <InvestmentTab
            mode={investmentMode}
            portfolioOrProfitValue={portfolioOrProfitValue}
            debtDue={investmentDebtDue}
            haulMet={investmentHaulMet}
            onModeChange={setInvestmentMode}
            onValueChange={(field, value) =>
              field === "portfolioOrProfitValue"
                ? setPortfolioOrProfitValue(value)
                : setInvestmentDebtDue(value)
            }
            onHaulMetChange={setInvestmentHaulMet}
          />
        )}
        {activeTab === "AGRICULTURE" && (
          <AgricultureTab
            inputMode={agricultureInputMode}
            harvestKg={harvestKg}
            harvestValueRupiah={harvestValueRupiah}
            irrigationType={irrigationType}
            onInputModeChange={setAgricultureInputMode}
            onHarvestKgChange={setHarvestKg}
            onHarvestValueRupiahChange={setHarvestValueRupiah}
            onIrrigationTypeChange={setIrrigationType}
          />
        )}
      </Card>

      <Card className="space-y-3 border-emerald-200 bg-emerald-50/40">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-900">
            <Calculator className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Hasil Perhitungan</span>
          </div>
          <Badge variant={isObligatory ? "success" : "neutral"}>
            {isObligatory ? "Wajib Zakat" : "Belum Wajib"}
          </Badge>
        </div>

        <div>
          <p className="text-xs text-ink-500">Estimasi Zakat</p>
          <p className="text-2xl font-bold text-primary">
            {formatRupiah(result.zakatAmount)}
          </p>
          {result.zakatType === "FITRAH" && result.riceKgTotal && (
            <p className="text-xs text-ink-700">
              Setara {formatDecimalId(result.riceKgTotal)} kg beras
            </p>
          )}
          {result.zakatType === "AGRICULTURE" && result.zakatKg && (
            <p className="text-xs text-ink-700">
              Setara {formatDecimalId(result.zakatKg)} kg hasil panen
            </p>
          )}
        </div>

        <p className="text-xs leading-relaxed text-ink-700">
          {result.explanation}
        </p>

        {isObligatory && exceedsOnlineMax && (
          <div className="rounded-lg border border-amber-200 bg-warning-soft/70 p-3 text-xs leading-relaxed text-amber-900">
            Nominal zakat melebihi batas transaksi online (
            {formatRupiah(DONATION_MAX_AMOUNT)}). Silakan hubungi lembaga/amil
            melalui halaman{" "}
            <Link href="/tentang" className="font-semibold underline">
              Tentang Kami
            </Link>{" "}
            untuk penunaian langsung.
          </div>
        )}

        <Button
          type="button"
          size="lg"
          fullWidth
          disabled={!canPay}
          onClick={() => setCheckoutOpen(true)}
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Tunaikan Zakat</span>
        </Button>
      </Card>

      <Card className="space-y-1.5 bg-slate-50 text-xs text-ink-500">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />
          <div className="space-y-1">
            <p>{ZAKAT_DISCLAIMER}</p>
            <p>Acuan nisab aktif: {config.sourceNote}</p>
            <p>
              Harga emas acuan: {formatRupiah(config.goldPricePerGram)}/gram
              {config.liveGoldPrice
                ? ` (${config.liveGoldPrice.materialType} · ${config.liveGoldPrice.sourceName}, ${formatDate(config.liveGoldPrice.recordedDate, "short")})`
                : " (konfigurasi lembaga)"}
            </p>
          </div>
        </div>
      </Card>

      <ZakatCheckoutSheet
        key={`${activeTab}-${result.zakatAmount}-${config.id}`}
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        configId={config.id}
        calculation={calculationInput}
        calculatedAmount={result.zakatAmount}
        initialUser={initialUser}
        midtransClientKey={midtransClientKey}
        midtransIsProduction={midtransIsProduction}
      />
        </>
      )}
    </div>
  );
}
