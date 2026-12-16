"use client";

import { useMemo, useState } from "react";
import { Calculator, CheckCircle2, Info, Lock } from "lucide-react";
import { openMidtransSnap } from "@/components/donation/snap-loader";
import { Badge } from "@/components/ui/badge";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DONATION_MAX_AMOUNT, DONATION_MIN_AMOUNT } from "@/config/donation";
import {
  FIDYAH_DISCLAIMER,
  FIDYAH_MAX_DAYS,
  KAFARAT_MAX_MEALS,
} from "@/config/zakat";
import { calculateFidyahKafarat } from "@/features/zakat/calculators/fidyah";
import type { ActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import { cn } from "@/lib/utils/cn";
import { formatRupiah } from "@/lib/utils/format";
import type { FidyahKafaratCalculationInput } from "@/lib/validations/fidyah";
import { RupiahInput } from "./rupiah-input";

export interface FidyahTabProps {
  config: ActiveZakatConfig;
  initialUser?: { name: string | null; email: string | null } | null;
  midtransClientKey?: string;
  midtransIsProduction: boolean;
}

function createIdempotencyKey(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function FidyahTab({
  config,
  initialUser,
  midtransClientKey,
  midtransIsProduction,
}: FidyahTabProps) {
  const [subType, setSubType] = useState<"FIDYAH" | "KAFARAT">("FIDYAH");
  const [days, setDays] = useState(1);
  const [reason, setReason] = useState("");
  const [kafaratMode, setKafaratMode] = useState<"MEALS" | "FIXED_AMOUNT">("MEALS");
  const [mealCount, setMealCount] = useState(10);
  const [fixedAmount, setFixedAmount] = useState(300_000);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [payerName, setPayerName] = useState(initialUser?.name ?? "");
  const [payerEmail, setPayerEmail] = useState(initialUser?.email ?? "");
  const [payerPhone, setPayerPhone] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [idempotencyKey] = useState(createIdempotencyKey);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const calculation: FidyahKafaratCalculationInput = useMemo(() => {
    if (subType === "FIDYAH") {
      return {
        type: "FIDYAH",
        days,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      };
    }
    if (kafaratMode === "FIXED_AMOUNT") {
      return {
        type: "KAFARAT",
        mode: "FIXED_AMOUNT",
        mealCount,
        fixedAmount,
      };
    }
    return {
      type: "KAFARAT",
      mode: "MEALS",
      mealCount,
    };
  }, [subType, days, reason, kafaratMode, mealCount, fixedAmount]);

  const result = useMemo(
    () => calculateFidyahKafarat(calculation, config),
    [calculation, config],
  );

  const validRange =
    result.amount >= DONATION_MIN_AMOUNT && result.amount <= DONATION_MAX_AMOUNT;

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setFieldErrors({});
    setSubmitting(true);

    let createdOrderId: string | null = null;
    try {
      const res = await fetch("/api/fidyah", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          calculation,
          expectedConfigId: config.id,
          payerName,
          payerEmail: payerEmail || undefined,
          payerPhone: payerPhone || undefined,
          isAnonymous,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        orderId?: string;
        fidyahTransactionId?: string;
        error?: string;
        fieldErrors?: Record<string, string>;
      } | null;

      if (!res.ok || !data?.orderId || !data.fidyahTransactionId) {
        setError(data?.error ?? "Gagal memproses transaksi fidyah/kafarat.");
        setFieldErrors(data?.fieldErrors ?? {});
        setSubmitting(false);
        return;
      }

      createdOrderId = data.orderId;
      const statusPath = `/zakat/status/${encodeURIComponent(createdOrderId)}`;

      const snapRes = await fetch("/api/payments/snap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fidyahTransactionId: data.fidyahTransactionId }),
      });
      const snapData = (await snapRes.json().catch(() => null)) as {
        snapToken?: string;
      } | null;

      if (!snapRes.ok || !snapData?.snapToken) {
        window.location.assign(statusPath);
        return;
      }

      const opened = await openMidtransSnap({
        snapToken: snapData.snapToken,
        clientKey: midtransClientKey,
        isProduction: midtransIsProduction,
        onComplete: () => window.location.assign(statusPath),
      });
      if (!opened) {
        window.location.assign(statusPath);
      }
    } catch {
      if (createdOrderId) {
        window.location.assign(`/zakat/status/${encodeURIComponent(createdOrderId)}`);
        return;
      }
      setError("Terjadi gangguan koneksi. Silakan coba kembali.");
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { value: "FIDYAH", label: "Fidyah Puasa" },
              { value: "KAFARAT", label: "Kafarat" },
            ] as const
          ).map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={subType === item.value}
              onClick={() => setSubType(item.value)}
              className={cn(
                "min-h-11 rounded-lg border px-3 text-sm font-semibold transition-colors",
                subType === item.value
                  ? "border-primary bg-primary-soft text-primary-hover"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {subType === "FIDYAH" ? (
          <div className="space-y-3.5">
            <Input
              label="Jumlah Hari Puasa yang Ditinggalkan"
              type="number"
              inputMode="numeric"
              min={1}
              max={FIDYAH_MAX_DAYS}
              value={String(days)}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (Number.isFinite(parsed) && parsed >= 1) {
                  setDays(Math.min(Math.trunc(parsed), FIDYAH_MAX_DAYS));
                }
              }}
              hint={`Tarif lembaga: ${formatRupiah(config.fidyahAmountPerDay)} / hari`}
            />
            <Input
              label="Alasan / Catatan (opsional)"
              value={reason}
              maxLength={200}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Lansia / sakit menahun / ibu hamil"
            />
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: "MEALS", label: "Santunan Makan" },
                  { value: "FIXED_AMOUNT", label: "Nominal Setara" },
                ] as const
              ).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={kafaratMode === item.value}
                  onClick={() => setKafaratMode(item.value)}
                  className={cn(
                    "min-h-11 rounded-lg border px-3 text-xs font-medium transition-colors",
                    kafaratMode === item.value
                      ? "border-primary bg-primary-soft text-primary-hover"
                      : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {kafaratMode === "MEALS" ? (
              <div className="space-y-2.5">
                <div className="flex gap-2">
                  {[10, 60].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setMealCount(preset)}
                      className={cn(
                        "min-h-11 flex-1 rounded-lg border px-3 text-xs font-semibold",
                        mealCount === preset
                          ? "border-primary bg-primary-soft text-primary-hover"
                          : "border-border-subtle bg-white text-ink-700",
                      )}
                    >
                      {preset} Orang Miskin
                    </button>
                  ))}
                </div>
                <Input
                  label="Jumlah Penerima Makan Fakir Miskin"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={KAFARAT_MAX_MEALS}
                  value={String(mealCount)}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (Number.isFinite(parsed) && parsed >= 1) {
                      setMealCount(Math.min(Math.trunc(parsed), KAFARAT_MAX_MEALS));
                    }
                  }}
                  hint={`Tarif lembaga: ${formatRupiah(config.kafaratMealUnitAmount)} / porsi`}
                />
              </div>
            ) : (
              <RupiahInput
                label="Nominal Kafarat Setara"
                value={fixedAmount}
                onChange={setFixedAmount}
              />
            )}
          </div>
        )}
      </Card>

      <Card className="space-y-3 border-emerald-200 bg-emerald-50/40">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-900">
            <Calculator className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Ringkasan {subType === "FIDYAH" ? "Fidyah" : "Kafarat"}</span>
          </div>
          <Badge variant="success">Pos Terpisah</Badge>
        </div>

        <div>
          <p className="text-xs text-ink-500">Total Pembayaran</p>
          <p className="text-2xl font-bold text-primary">
            {formatRupiah(result.amount)}
          </p>
        </div>

        <p className="text-xs leading-relaxed text-ink-700">{result.explanation}</p>

        <Button
          type="button"
          size="lg"
          fullWidth
          disabled={!validRange}
          onClick={() => setCheckoutOpen(true)}
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Tunaikan {subType === "FIDYAH" ? "Fidyah" : "Kafarat"}</span>
        </Button>
      </Card>

      <Card className="space-y-1.5 bg-slate-50 text-xs text-ink-500">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />
          <div className="space-y-1">
            <p>{FIDYAH_DISCLAIMER}</p>
            <p>
              Dana dicatat terpisah pada pos Fidyah &amp; Kafarat dan hanya
              disalurkan dalam bentuk pangan atau santunan fakir miskin.
            </p>
          </div>
        </div>
      </Card>

      <BottomSheet
        open={checkoutOpen}
        onClose={() => !submitting && setCheckoutOpen(false)}
        title={`Tunaikan ${subType === "FIDYAH" ? "Fidyah" : "Kafarat"}`}
      >
        <form onSubmit={handleCheckout} className="space-y-3.5">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
            <p className="text-xs text-ink-500">
              {subType === "FIDYAH" ? "Pembayaran Fidyah" : "Pembayaran Kafarat"}
            </p>
            <p className="text-lg font-bold text-primary">
              {formatRupiah(result.amount)}
            </p>
          </div>

          <Input
            label="Nama Lengkap"
            value={payerName}
            onChange={(e) => setPayerName(e.target.value)}
            required
            error={fieldErrors.payerName}
          />
          <Input
            label="Email"
            type="email"
            value={payerEmail}
            onChange={(e) => setPayerEmail(e.target.value)}
            error={fieldErrors.payerEmail}
          />
          <Input
            label="Nomor WhatsApp"
            type="tel"
            value={payerPhone}
            onChange={(e) => setPayerPhone(e.target.value)}
            error={fieldErrors.payerPhone}
          />

          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink-700">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="h-5 w-5 rounded border-border-strong text-primary focus:ring-primary"
            />
            <span>Sembunyikan nama (Hamba Allah)</span>
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2 text-xs text-red-700"
            >
              {error}
            </p>
          )}

          <Button type="submit" size="lg" fullWidth loading={submitting}>
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>Lanjut Pembayaran</span>
          </Button>
        </form>
      </BottomSheet>
    </div>
  );
}
