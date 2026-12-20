"use client";

import { useActionState, useState } from "react";
import { Calculator, CheckCircle2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  saveZakatConfigAction,
  type SaveZakatConfigActionState,
} from "@/features/zakat/actions/save-config-action";
import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import type { LiveGoldPriceInfo } from "@/features/zakat/services/gold-price";
import { formatJakartaDateInput, formatRupiah } from "@/lib/utils/format";

const INITIAL_STATE: SaveZakatConfigActionState = { status: "idle" };

function toDateInputValue(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) {
    return formatJakartaDateInput(new Date());
  }
  return formatJakartaDateInput(date);
}

export interface ZakatConfigFormProps {
  activeConfig: ActiveZakatConfig | null;
  liveGoldPrice?: LiveGoldPriceInfo | null;
}

export function ZakatConfigForm({
  activeConfig,
  liveGoldPrice,
}: ZakatConfigFormProps) {
  const [state, formAction, pending] = useActionState(
    saveZakatConfigAction,
    INITIAL_STATE,
  );
  const [effectiveFrom, setEffectiveFrom] = useState(() =>
    toDateInputValue(activeConfig?.effectiveFrom),
  );
  const [goldPrice, setGoldPrice] = useState(
    activeConfig?.goldPricePerGram ?? "",
  );
  const [silverPrice, setSilverPrice] = useState(
    activeConfig?.silverPricePerGram ?? "15000",
  );
  const [nisabGrams, setNisabGrams] = useState(
    activeConfig?.nisabGoldGrams ?? "",
  );
  const [nisabSilverGrams, setNisabSilverGrams] = useState(
    activeConfig?.nisabSilverGrams ?? "595",
  );
  const [nisabMaal, setNisabMaal] = useState(activeConfig?.nisabMaal ?? "");
  const [nisabMonthly, setNisabMonthly] = useState(
    activeConfig?.nisabIncomeMonthly ?? "",
  );
  const [nisabAgricultureKg, setNisabAgricultureKg] = useState(
    activeConfig?.nisabAgricultureKg ?? "653",
  );
  const [agriculturePrice, setAgriculturePrice] = useState(
    activeConfig?.agricultureCommodityPricePerKg ?? "7000",
  );
  const [rateIncome, setRateIncome] = useState(activeConfig?.rateIncome ?? "");
  const [rateMaal, setRateMaal] = useState(activeConfig?.rateMaal ?? "");
  const [rateAgricultureRain, setRateAgricultureRain] = useState(
    activeConfig?.rateAgricultureRain ?? "0.10000",
  );
  const [rateAgricultureIrrigated, setRateAgricultureIrrigated] = useState(
    activeConfig?.rateAgricultureIrrigated ?? "0.05000",
  );
  const [fitrahAmount, setFitrahAmount] = useState(
    activeConfig?.fitrahAmountPerPerson ?? "",
  );
  const [fitrahRiceKg, setFitrahRiceKg] = useState(
    activeConfig?.fitrahRiceKgPerPerson ?? "",
  );
  const [fidyahAmountPerDay, setFidyahAmountPerDay] = useState(
    activeConfig?.fidyahAmountPerDay ?? "45000",
  );
  const [kafaratMealUnitAmount, setKafaratMealUnitAmount] = useState(
    activeConfig?.kafaratMealUnitAmount ?? "30000",
  );
  const [hijriYear, setHijriYear] = useState(
    activeConfig?.hijriYear ? String(activeConfig.hijriYear) : "",
  );
  const [sourceNote, setSourceNote] = useState(activeConfig?.sourceNote ?? "");

  function handleDeriveNisab() {
    const price = Number(goldPrice);
    const grams = Number(nisabGrams);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(grams) || grams <= 0) {
      return;
    }
    const maal = Math.round(price * grams);
    const monthly = Math.round(maal / 12);
    setNisabMaal(String(maal));
    setNisabMonthly(String(monthly));
  }

  function handleApplyLiveGoldPrice() {
    if (!liveGoldPrice) return;
    const price = liveGoldPrice.pricePerGram;
    const gramsValue = nisabGrams.trim() || "85";
    const grams = Number(gramsValue);
    setGoldPrice(String(price));
    if (!nisabGrams.trim()) {
      setNisabGrams(gramsValue);
    }
    if (Number.isFinite(grams) && grams > 0) {
      const maal = Math.round(price * grams);
      const monthly = Math.round(maal / 12);
      setNisabMaal(String(maal));
      setNisabMonthly(String(monthly));
    }
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-ink-900">
            Aktifkan Konfigurasi Baru
          </h2>
          <p className="text-xs text-ink-500">
            Menyimpan konfigurasi baru akan menonaktifkan konfigurasi lama
            (riwayat tetap tersimpan).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {liveGoldPrice && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleApplyLiveGoldPrice}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>
                Pakai Harga Live ({formatRupiah(liveGoldPrice.pricePerGram)}/gr)
              </span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDeriveNisab}
            disabled={!goldPrice || !nisabGrams}
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            <span>Hitung Nisab dari Harga Emas</span>
          </Button>
        </div>
      </div>

      {state.status === "error" && state.message && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2 text-xs text-red-700"
        >
          {state.message}
        </div>
      )}

      {state.status === "success" && state.message && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-success-soft px-3 py-2 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}

      <form action={formAction} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Input
            name="effectiveFrom"
            type="date"
            label="Berlaku Mulai"
            value={effectiveFrom}
            onChange={(e) => setEffectiveFrom(e.target.value)}
            error={state.fieldErrors?.effectiveFrom}
            required
          />
          <Input
            name="goldPricePerGram"
            type="number"
            step="0.01"
            min="1"
            label="Harga Emas / Gram (Rp)"
            value={goldPrice}
            onChange={(e) => setGoldPrice(e.target.value)}
            placeholder="Contoh: 1500000"
            error={state.fieldErrors?.goldPricePerGram}
            required
          />
          <Input
            name="nisabGoldGrams"
            type="number"
            step="0.0001"
            min="0.0001"
            label="Nisab Emas (gram)"
            value={nisabGrams}
            onChange={(e) => setNisabGrams(e.target.value)}
            placeholder="Contoh: 85"
            error={state.fieldErrors?.nisabGoldGrams}
            required
          />
          <Input
            name="nisabMaal"
            type="number"
            step="0.01"
            min="1"
            label="Nisab Maal (Rp / tahun)"
            value={nisabMaal}
            onChange={(e) => setNisabMaal(e.target.value)}
            error={state.fieldErrors?.nisabMaal}
            required
          />
          <Input
            name="nisabIncomeMonthly"
            type="number"
            step="0.01"
            min="1"
            label="Nisab Penghasilan (Rp / bulan)"
            value={nisabMonthly}
            onChange={(e) => setNisabMonthly(e.target.value)}
            error={state.fieldErrors?.nisabIncomeMonthly}
            required
          />
          <Input
            name="rateIncome"
            type="number"
            step="0.00001"
            min="0.00001"
            max="0.99999"
            label="Tarif Zakat Penghasilan (desimal)"
            value={rateIncome}
            onChange={(e) => setRateIncome(e.target.value)}
            placeholder="Contoh: 0.025"
            error={state.fieldErrors?.rateIncome}
            required
          />
          <Input
            name="rateMaal"
            type="number"
            step="0.00001"
            min="0.00001"
            max="0.99999"
            label="Tarif Zakat Maal (desimal)"
            value={rateMaal}
            onChange={(e) => setRateMaal(e.target.value)}
            placeholder="Contoh: 0.025"
            error={state.fieldErrors?.rateMaal}
            required
          />
          <Input
            name="fitrahAmountPerPerson"
            type="number"
            step="0.01"
            min="1"
            label="Zakat Fitrah / Jiwa (Rp)"
            value={fitrahAmount}
            onChange={(e) => setFitrahAmount(e.target.value)}
            placeholder="Contoh: 45000"
            error={state.fieldErrors?.fitrahAmountPerPerson}
            required
          />
          <Input
            name="fitrahRiceKgPerPerson"
            type="number"
            step="0.001"
            min="0.001"
            label="Takaran Beras Fitrah / Jiwa (kg, opsional)"
            value={fitrahRiceKg}
            onChange={(e) => setFitrahRiceKg(e.target.value)}
            placeholder="Contoh: 2.5"
            error={state.fieldErrors?.fitrahRiceKgPerPerson}
          />
          <Input
            name="hijriYear"
            type="number"
            min="1400"
            max="1600"
            label="Tahun Hijriah (opsional)"
            value={hijriYear}
            onChange={(e) => setHijriYear(e.target.value)}
            placeholder="Contoh: 1447"
            error={state.fieldErrors?.hijriYear}
          />
          <Input
            name="silverPricePerGram"
            type="number"
            step="0.01"
            min="1"
            label="Harga Perak / Gram (Rp)"
            value={silverPrice}
            onChange={(e) => setSilverPrice(e.target.value)}
            error={state.fieldErrors?.silverPricePerGram}
            required
          />
          <Input
            name="nisabSilverGrams"
            type="number"
            step="0.0001"
            min="0.0001"
            label="Nisab Perak (gram)"
            value={nisabSilverGrams}
            onChange={(e) => setNisabSilverGrams(e.target.value)}
            error={state.fieldErrors?.nisabSilverGrams}
            required
          />
          <Input
            name="nisabAgricultureKg"
            type="number"
            step="0.001"
            min="1"
            label="Nisab Pertanian (kg)"
            value={nisabAgricultureKg}
            onChange={(e) => setNisabAgricultureKg(e.target.value)}
            error={state.fieldErrors?.nisabAgricultureKg}
            required
          />
          <Input
            name="agricultureCommodityPricePerKg"
            type="number"
            step="0.01"
            min="1"
            label="Harga Gabah/Beras Pertanian / kg (Rp)"
            value={agriculturePrice}
            onChange={(e) => setAgriculturePrice(e.target.value)}
            error={state.fieldErrors?.agricultureCommodityPricePerKg}
            required
          />
          <Input
            name="rateAgricultureRain"
            type="number"
            step="0.00001"
            min="0.00001"
            max="0.99999"
            label="Tarif Pertanian Tadah Hujan (desimal)"
            value={rateAgricultureRain}
            onChange={(e) => setRateAgricultureRain(e.target.value)}
            error={state.fieldErrors?.rateAgricultureRain}
            required
          />
          <Input
            name="rateAgricultureIrrigated"
            type="number"
            step="0.00001"
            min="0.00001"
            max="0.99999"
            label="Tarif Pertanian Irigasi (desimal)"
            value={rateAgricultureIrrigated}
            onChange={(e) => setRateAgricultureIrrigated(e.target.value)}
            error={state.fieldErrors?.rateAgricultureIrrigated}
            required
          />
          <Input
            name="fidyahAmountPerDay"
            type="number"
            step="0.01"
            min="1"
            label="Tarif Fidyah / Hari (Rp)"
            value={fidyahAmountPerDay}
            onChange={(e) => setFidyahAmountPerDay(e.target.value)}
            error={state.fieldErrors?.fidyahAmountPerDay}
            required
          />
          <Input
            name="kafaratMealUnitAmount"
            type="number"
            step="0.01"
            min="1"
            label="Santunan Makan Kafarat / Orang (Rp)"
            value={kafaratMealUnitAmount}
            onChange={(e) => setKafaratMealUnitAmount(e.target.value)}
            error={state.fieldErrors?.kafaratMealUnitAmount}
            required
          />
        </div>

        <Textarea
          name="sourceNote"
          label="Sumber Rujukan / Ketetapan Resmi (Wajib)"
          value={sourceNote}
          onChange={(e) => setSourceNote(e.target.value)}
          placeholder="Contoh: SK BAZNAS No. ... Tahun ... tentang Nilai Nisab Zakat"
          rows={3}
          error={state.fieldErrors?.sourceNote}
          required
        />

        <div className="flex justify-end">
          <Button type="submit" loading={pending}>
            Simpan &amp; Aktifkan Konfigurasi
          </Button>
        </div>
      </form>
    </Card>
  );
}
