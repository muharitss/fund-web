"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Calculator, CheckCircle2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DONATION_MAX_AMOUNT } from "@/config/donation";
import { ZAKAT_DISCLAIMER } from "@/config/zakat";
import {
  calculateFitrahZakat,
  calculateIncomeZakat,
  calculateMaalZakat,
  type FitrahPaymentMode,
  type IncomePeriod,
  type ZakatCalculationInput,
} from "@/features/zakat/calculators";
import { formatDecimalId } from "@/features/zakat/calculators/decimal-math";
import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import { cn } from "@/lib/utils/cn";
import { formatRupiah } from "@/lib/utils/format";
import { FitrahTab } from "./fitrah-tab";
import { IncomeTab } from "./income-tab";
import { MaalTab } from "./maal-tab";
import { ZakatCheckoutSheet } from "./zakat-checkout-sheet";

type TabId = "INCOME" | "MAAL" | "FITRAH";

export interface ZakatCalculatorProps {
  config: ActiveZakatConfig;
  initialUser?: { name: string | null; email: string | null } | null;
  midtransClientKey?: string;
  midtransIsProduction: boolean;
}

export function ZakatCalculator({
  config,
  initialUser,
  midtransClientKey,
  midtransIsProduction,
}: ZakatCalculatorProps) {
  const [activeTab, setActiveTab] = useState<TabId>("INCOME");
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

  const calculationInput: ZakatCalculationInput = useMemo(() => {
    if (activeTab === "INCOME") {
      return {
        zakatType: "INCOME",
        period: incomePeriod,
        monthlyIncome,
        otherMonthlyIncome,
        monthlyDebt,
      };
    }
    if (activeTab === "MAAL") {
      return { zakatType: "MAAL", ...maalState };
    }
    return { zakatType: "FITRAH", personCount, paymentMode };
  }, [
    activeTab,
    incomePeriod,
    monthlyIncome,
    otherMonthlyIncome,
    monthlyDebt,
    maalState,
    personCount,
    paymentMode,
  ]);

  const result = useMemo(() => {
    if (calculationInput.zakatType === "INCOME") {
      return calculateIncomeZakat(calculationInput, config);
    }
    if (calculationInput.zakatType === "MAAL") {
      return calculateMaalZakat(calculationInput, config);
    }
    return calculateFitrahZakat(calculationInput, config);
  }, [calculationInput, config]);

  const isObligatory = result.isObligatory && result.zakatAmount > 0;
  const exceedsOnlineMax = result.zakatAmount > DONATION_MAX_AMOUNT;
  const canPay = isObligatory && !exceedsOnlineMax;

  return (
    <div className="space-y-4">
      <div role="tablist" className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
        {(
          [
            { id: "INCOME", label: "Penghasilan" },
            { id: "MAAL", label: "Maal" },
            { id: "FITRAH", label: "Fitrah" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "min-h-11 rounded-md px-2 text-xs font-semibold transition-colors",
              activeTab === tab.id
                ? "bg-white text-ink-900 shadow-xs"
                : "text-ink-500 hover:text-ink-900",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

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
    </div>
  );
}
