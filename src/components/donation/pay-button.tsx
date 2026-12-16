"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openMidtransSnap } from "./snap-loader";

export interface PayButtonPayload {
  programId: string;
  amount: number;
  packageId?: string;
  packageQuantity?: number;
  donorName: string;
  donorEmail?: string;
  donorPhone?: string;
  onBehalfOf?: string;
  isAnonymous: boolean;
  message?: string;
  wakafPledgeAccepted?: boolean;
}

export interface PayButtonProps {
  idempotencyKey: string;
  payload: PayButtonPayload;
  midtransClientKey?: string;
  midtransIsProduction: boolean;
  disabled?: boolean;
  onError: (message: string, fieldErrors?: Record<string, string>) => void;
}

export function PayButton({
  idempotencyKey,
  payload,
  midtransClientKey,
  midtransIsProduction,
  disabled,
  onError,
}: PayButtonProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  async function handlePay() {
    if (submitting || disabled) return;
    setSubmitting(true);
    onError("");

    let createdOrderId: string | null = null;
    try {
      const donationRes = await fetch("/api/donations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(payload),
      });

      const donationData = (await donationRes.json().catch(() => null)) as {
        orderId?: string;
        donationId?: string;
        error?: string;
        fieldErrors?: Record<string, string>;
      } | null;

      if (!donationRes.ok || !donationData?.orderId || !donationData.donationId) {
        onError(
          donationData?.error ?? "Gagal memproses data donasi.",
          donationData?.fieldErrors,
        );
        setSubmitting(false);
        return;
      }

      createdOrderId = donationData.orderId;
      const statusPath = `/donasi/status/${encodeURIComponent(createdOrderId)}`;

      const snapRes = await fetch("/api/payments/snap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ donationId: donationData.donationId }),
      });

      const snapData = (await snapRes.json().catch(() => null)) as {
        snapToken?: string;
        error?: string;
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
        router.push(`/donasi/status/${encodeURIComponent(createdOrderId)}`);
        return;
      }
      onError("Terjadi gangguan koneksi. Silakan coba kembali.");
      setSubmitting(false);
    }
  }

  return (
    <Button
      type="button"
      size="lg"
      fullWidth
      loading={submitting}
      disabled={disabled || submitting}
      onClick={handlePay}
    >
      <Lock className="h-4 w-4" aria-hidden="true" />
      <span>Lanjut Pembayaran</span>
    </Button>
  );
}
