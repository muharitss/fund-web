"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, History, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  claimGuestHistoryAction,
  sendGuestClaimEmailAction,
  type ClaimActionState,
} from "@/features/donations/actions/claim-actions";

interface ClaimHistoryBannerProps {
  totalClaimable: number;
  emailVerified: boolean;
  email: string;
  claimToken?: string;
}

const INITIAL_CLAIM_STATE: ClaimActionState = { status: "idle" };

export function ClaimHistoryBanner({
  totalClaimable,
  emailVerified,
  email,
  claimToken,
}: ClaimHistoryBannerProps) {
  const [claimState, claimAction, isClaimPending] = useActionState(
    claimGuestHistoryAction,
    INITIAL_CLAIM_STATE,
  );
  const [emailStatus, setEmailStatus] = useState<ClaimActionState>({
    status: "idle",
  });
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  if (totalClaimable === 0 && !claimToken && claimState.status !== "claimed") {
    return null;
  }

  async function handleSendVerification() {
    setIsSendingEmail(true);
    try {
      const res = await sendGuestClaimEmailAction();
      setEmailStatus(res);
    } finally {
      setIsSendingEmail(false);
    }
  }

  return (
    <Card className="space-y-3 border-emerald-200 bg-emerald-50/60 p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-primary ring-1 ring-emerald-200">
          <History className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="text-sm font-bold text-ink-900">
            {claimState.status === "claimed"
              ? "Riwayat Berhasil Ditautkan"
              : `${totalClaimable} Transaksi Guest Ditemukan`}
          </h2>
          <p className="text-xs leading-relaxed text-ink-700">
            {claimState.status === "claimed"
              ? claimState.message
              : emailVerified || claimToken
                ? `Tersedia riwayat donasi/zakat guest dengan email ${email} yang dapat ditautkan ke akun Anda.`
                : `Ada ${totalClaimable} transaksi guest dengan email ${email}. Verifikasi kepemilikan email terlebih dahulu untuk menautkannya secara aman.`}
          </p>
        </div>
      </div>

      {claimState.status === "error" && (
        <p className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2 text-xs font-medium text-red-800">
          {claimState.message}
        </p>
      )}

      {emailStatus.status === "sent" && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs text-emerald-900">
          <MailCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span>{emailStatus.message}</span>
        </div>
      )}

      {emailStatus.status === "error" && (
        <p className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2 text-xs font-medium text-red-800">
          {emailStatus.message}
        </p>
      )}

      {claimState.status === "claimed" ? (
        <div className="flex items-center gap-2 text-xs font-semibold text-primary">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Riwayat akun Anda telah diperbarui.</span>
        </div>
      ) : emailVerified || claimToken ? (
        <form action={claimAction}>
          {claimToken && (
            <input type="hidden" name="claimToken" value={claimToken} />
          )}
          <Button type="submit" size="sm" fullWidth loading={isClaimPending}>
            {claimToken
              ? "Verifikasi Email & Klaim Riwayat"
              : "Tautkan Riwayat ke Akun Saya"}
          </Button>
        </form>
      ) : (
        <Button
          type="button"
          size="sm"
          fullWidth
          loading={isSendingEmail}
          onClick={handleSendVerification}
        >
          Kirim Tautan Verifikasi Email
        </Button>
      )}
    </Card>
  );
}
