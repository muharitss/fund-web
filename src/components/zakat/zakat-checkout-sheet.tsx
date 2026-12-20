"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { openMidtransSnap } from "@/components/donation/snap-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { DONATION_MAX_AMOUNT } from "@/config/donation";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";
import type { ZakatCalculationInput } from "@/features/zakat/calculators";
import { formatRupiah } from "@/lib/utils/format";
import { RupiahInput } from "./rupiah-input";

function createIdempotencyKey(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export interface ZakatCheckoutSheetProps {
  open: boolean;
  onClose: () => void;
  configId: string;
  calculation: ZakatCalculationInput;
  calculatedAmount: number;
  initialUser?: {
    name: string | null;
    email: string | null;
  } | null;
  midtransClientKey?: string;
  midtransIsProduction: boolean;
}

export function ZakatCheckoutSheet({
  open,
  onClose,
  configId,
  calculation,
  calculatedAmount,
  initialUser,
  midtransClientKey,
  midtransIsProduction,
}: ZakatCheckoutSheetProps) {
  const router = useRouter();
  const [muzakkiName, setMuzakkiName] = useState(initialUser?.name ?? "");
  const [muzakkiEmail, setMuzakkiEmail] = useState(initialUser?.email ?? "");
  const [muzakkiPhone, setMuzakkiPhone] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [useCustomAmount, setUseCustomAmount] = useState(false);
  const [customAmount, setCustomAmount] = useState(calculatedAmount);
  const [idempotencyKey, setIdempotencyKey] = useState(createIdempotencyKey);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setFieldErrors({});

    if (useCustomAmount && customAmount < calculatedAmount) {
      setFieldErrors({
        customAmount: `Nominal bayar minimal sebesar hasil hitung (${formatRupiah(calculatedAmount)})`,
      });
      return;
    }

    setSubmitting(true);
    let createdOrderId: string | null = null;
    try {
      const res = await fetch("/api/zakat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          calculation,
          expectedConfigId: configId,
          expectedCalculatedAmount: calculatedAmount,
          ...(useCustomAmount ? { customAmount } : {}),
          muzakkiName,
          muzakkiEmail: muzakkiEmail || undefined,
          muzakkiPhone: muzakkiPhone || undefined,
          isAnonymous,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        orderId?: string;
        zakatTransactionId?: string;
        error?: string;
        fieldErrors?: Record<string, string>;
      } | null;

      if (!res.ok || !data?.orderId || !data.zakatTransactionId) {
        setError(data?.error ?? "Gagal memproses transaksi zakat.");
        setFieldErrors(data?.fieldErrors ?? {});
        setSubmitting(false);
        return;
      }

      createdOrderId = data.orderId;
      const statusPath = `/zakat/status/${encodeURIComponent(createdOrderId)}`;

      const snapRes = await fetch("/api/payments/snap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zakatTransactionId: data.zakatTransactionId }),
      });

      const snapData = (await snapRes.json().catch(() => null)) as {
        snapToken?: string;
      } | null;

      if (!snapRes.ok || !snapData?.snapToken) {
        router.push(statusPath);
        return;
      }

      const opened = await openMidtransSnap({
        snapToken: snapData.snapToken,
        clientKey: midtransClientKey,
        isProduction: midtransIsProduction,
        onComplete: () => {
          router.push(statusPath);
        },
      });
      if (!opened) {
        router.push(statusPath);
      }
    } catch {
      if (createdOrderId) {
        router.push(`/zakat/status/${encodeURIComponent(createdOrderId)}`);
        return;
      }
      setError("Terjadi gangguan koneksi. Silakan coba kembali.");
      setSubmitting(false);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`Tunaikan ${ZAKAT_TYPE_LABELS[calculation.zakatType]}`}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="rounded-lg bg-primary-soft p-3 text-sm">
          <p className="text-xs text-ink-700">Nominal hasil perhitungan</p>
          <p className="text-lg font-bold text-primary">
            {formatRupiah(calculatedAmount)}
          </p>
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-ink-900">
          <input
            type="checkbox"
            checked={useCustomAmount}
            onChange={(e) => {
              setUseCustomAmount(e.target.checked);
              if (e.target.checked && customAmount < calculatedAmount) {
                setCustomAmount(calculatedAmount);
              }
              setIdempotencyKey(createIdempotencyKey());
            }}
            className="h-5 w-5 rounded border-border-strong text-primary focus:ring-primary"
          />
          <span>Bayar nominal lebih besar (pembulatan ke atas)</span>
        </label>

        {useCustomAmount && (
          <RupiahInput
            label="Nominal Zakat yang Dibayar"
            value={customAmount}
            max={DONATION_MAX_AMOUNT}
            onChange={(nextValue) => {
              setCustomAmount(nextValue);
              setIdempotencyKey(createIdempotencyKey());
            }}
            helperText={`Minimal ${formatRupiah(calculatedAmount)} · Maksimal ${formatRupiah(DONATION_MAX_AMOUNT)}`}
            error={fieldErrors.customAmount}
          />
        )}

        <Input
          label="Nama Muzakki"
          value={muzakkiName}
          onChange={(e) => setMuzakkiName(e.target.value)}
          placeholder="Nama lengkap"
          error={fieldErrors.muzakkiName}
          required
        />
        <Input
          label="Email"
          type="email"
          value={muzakkiEmail}
          onChange={(e) => setMuzakkiEmail(e.target.value)}
          placeholder="nama@email.com"
          error={fieldErrors.muzakkiEmail}
        />
        <Input
          label="Nomor WhatsApp"
          type="tel"
          value={muzakkiPhone}
          onChange={(e) => setMuzakkiPhone(e.target.value)}
          placeholder="081234567890"
          hint="Isi email atau WhatsApp (minimal salah satu)."
          error={fieldErrors.muzakkiPhone}
        />

        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-ink-700">
          <input
            type="checkbox"
            checked={isAnonymous}
            onChange={(e) => setIsAnonymous(e.target.checked)}
            className="h-5 w-5 rounded border-border-strong text-primary focus:ring-primary"
          />
          <span>Sembunyikan nama saya (Hamba Allah)</span>
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-red-700"
          >
            {error}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          fullWidth
          loading={submitting}
          disabled={submitting}
        >
          <Lock className="h-4 w-4" aria-hidden="true" />
          <span>
            Lanjut Pembayaran (
            {formatRupiah(useCustomAmount ? customAmount : calculatedAmount)})
          </span>
        </Button>
      </form>
    </BottomSheet>
  );
}
