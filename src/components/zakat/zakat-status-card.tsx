"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { DonationStatus, ZakatType } from "@prisma/client";
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { openMidtransSnap } from "@/components/donation/snap-loader";
import { usePaymentPolling } from "@/components/donation/use-payment-polling";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DONATION_STATUS_META } from "@/config/donation";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export interface ZakatStatusCardProps {
  zakat: {
    orderId: string;
    zakatType: ZakatType;
    amount: string;
    status: DonationStatus;
    paymentType: string | null;
    createdAt: string;
    paidAt: string | null;
    expiresAt: string | null;
    snapToken: string | null;
  };
  midtransClientKey?: string;
  midtransIsProduction: boolean;
  isDevMockMode: boolean;
}

function StatusIcon({ status }: { status: DonationStatus }) {
  if (status === "PAID") {
    return (
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-green-700">
        <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
      </div>
    );
  }
  if (status === "PENDING") {
    return (
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-warning-soft text-amber-700">
        <Clock className="h-8 w-8" aria-hidden="true" />
      </div>
    );
  }
  if (status === "REFUNDED") {
    return (
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-ink-700">
        <RotateCcw className="h-8 w-8" aria-hidden="true" />
      </div>
    );
  }
  return (
    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-danger-soft text-red-700">
      <XCircle className="h-8 w-8" aria-hidden="true" />
    </div>
  );
}

export function ZakatStatusCard({
  zakat,
  midtransClientKey,
  midtransIsProduction,
  isDevMockMode,
}: ZakatStatusCardProps) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [feedback, setFeedback] = useState("");
  const { isPolling, pollingStopped } = usePaymentPolling(zakat.status);

  const meta = DONATION_STATUS_META[zakat.status];
  const displayTime = zakat.paidAt ?? zakat.createdAt;
  const zakatLabel = ZAKAT_TYPE_LABELS[zakat.zakatType];

  async function handleCheckStatus() {
    if (checking) return;
    setChecking(true);
    setFeedback("");
    try {
      const res = await fetch("/api/payments/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: zakat.orderId }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setFeedback(data?.error ?? "Gagal memeriksa status pembayaran.");
      } else {
        router.refresh();
      }
    } catch {
      setFeedback("Gagal memeriksa status. Coba lagi beberapa saat.");
    } finally {
      setChecking(false);
    }
  }

  async function handleResumePayment() {
    if (reopening) return;
    setReopening(true);
    setFeedback("");
    try {
      let token = zakat.snapToken;
      if (!token) {
        const res = await fetch("/api/payments/snap", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: zakat.orderId }),
        });
        const data = (await res.json().catch(() => null)) as {
          snapToken?: string;
          error?: string;
        } | null;
        if (!res.ok || !data?.snapToken) {
          setFeedback(data?.error ?? "Sesi pembayaran tidak dapat dibuka.");
          setReopening(false);
          return;
        }
        token = data.snapToken;
      }

      const opened = await openMidtransSnap({
        snapToken: token,
        clientKey: midtransClientKey,
        isProduction: midtransIsProduction,
        onComplete: () => {
          router.refresh();
        },
      });
      if (!opened) {
        setFeedback(
          "Mode simulasi lokal aktif. Gunakan tombol simulasi atau cek status di bawah.",
        );
      }
    } catch {
      setFeedback("Gagal membuka jendela pembayaran.");
    } finally {
      setReopening(false);
    }
  }

  async function handleDevSimulate(
    outcome: "PAID" | "FAILED" | "EXPIRED" | "CANCELLED",
  ) {
    if (simulating) return;
    setSimulating(true);
    setFeedback("");
    try {
      const res = await fetch("/api/payments/dev-simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: zakat.orderId, outcome }),
      });
      if (!res.ok) {
        setFeedback("Simulasi gagal dijalankan.");
      } else {
        router.refresh();
      }
    } catch {
      setFeedback("Terjadi gangguan saat menjalankan simulasi.");
    } finally {
      setSimulating(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4 text-center">
        <StatusIcon status={zakat.status} />
        <div className="space-y-1.5">
          <Badge variant={meta.variant}>{meta.label}</Badge>
          <h1 className="text-lg font-bold text-ink-900">
            {zakat.status === "PAID"
              ? "Semoga Allah Menerima Zakat Anda"
              : "Status Pembayaran Zakat"}
          </h1>
          <p className="text-sm text-ink-500">
            {zakat.status === "PAID"
              ? "Terima kasih, pembayaran zakat Anda telah kami terima dan dicatat terpisah."
              : meta.description}
          </p>
        </div>

        <div className="space-y-2 rounded-lg bg-slate-50 p-3.5 text-left text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Order ID</span>
            <span className="font-mono text-xs font-semibold text-ink-900">
              {zakat.orderId}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Jenis Zakat</span>
            <span className="text-right font-semibold text-ink-900">
              {zakatLabel}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Nominal</span>
            <span className="font-bold text-primary">
              {formatRupiah(zakat.amount)}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Waktu</span>
            <span className="text-right text-ink-900">
              {formatDate(displayTime, "datetime")}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-ink-500">Metode</span>
            <span className="text-right uppercase text-ink-900">
              {zakat.paymentType || "Belum dipilih"}
            </span>
          </div>
          {zakat.status === "PENDING" && zakat.expiresAt && (
            <div className="flex justify-between gap-2">
              <span className="text-ink-500">Batas Waktu</span>
              <span className="text-right font-medium text-amber-700">
                {formatDate(zakat.expiresAt, "datetime")}
              </span>
            </div>
          )}
        </div>

        {isPolling && (
          <p className="text-xs text-ink-500">
            Memantau pembaruan status pembayaran secara otomatis...
          </p>
        )}
        {pollingStopped && (
          <p className="text-xs text-ink-500">
            Pemantauan otomatis selesai. Tekan &ldquo;Cek Status&rdquo; jika
            Anda sudah membayar.
          </p>
        )}

        {feedback && (
          <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-ink-700">
            {feedback}
          </p>
        )}

        {zakat.status === "PENDING" && (
          <div className="space-y-2 pt-1">
            {midtransClientKey && (
              <Button
                type="button"
                size="lg"
                fullWidth
                loading={reopening}
                onClick={handleResumePayment}
              >
                Lanjutkan Pembayaran
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="md"
              fullWidth
              loading={checking}
              onClick={handleCheckStatus}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Cek Status</span>
            </Button>
          </div>
        )}

        {zakat.status === "PAID" && (
          <div className="flex flex-col gap-2 pt-1">
            <Link
              href="/zakat"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Kembali ke Halaman Zakat
            </Link>
            <Link
              href="/akun/riwayat?tab=zakat"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-white px-4 text-sm font-semibold text-ink-900 hover:bg-slate-50"
            >
              Lihat Riwayat Zakat
            </Link>
          </div>
        )}

        {(zakat.status === "FAILED" ||
          zakat.status === "EXPIRED" ||
          zakat.status === "CANCELLED" ||
          zakat.status === "REFUNDED") && (
          <Link
            href="/zakat"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Hitung &amp; Tunaikan Lagi
          </Link>
        )}
      </Card>

      {isDevMockMode && zakat.status === "PENDING" && (
        <Card className="space-y-2 border-dashed border-amber-300 bg-warning-soft/50">
          <p className="text-xs font-semibold text-amber-800">
            Simulasi Development (Mock Midtrans)
          </p>
          <div className="grid grid-cols-3 gap-2">
            <Button
              type="button"
              size="sm"
              loading={simulating}
              onClick={() => handleDevSimulate("PAID")}
            >
              Berhasil
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              loading={simulating}
              onClick={() => handleDevSimulate("FAILED")}
            >
              Gagal
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={simulating}
              onClick={() => handleDevSimulate("EXPIRED")}
            >
              Kedaluwarsa
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
