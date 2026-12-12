"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { UserDonationSummary } from "@/features/donations/services/get-user-summary";
import { formatDate, formatRupiah } from "@/lib/utils/format";

const HIDE_SUMMARY_STORAGE_KEY = "fz_hide_donation_summary";
const MASKED_AMOUNT = "••••••";

export interface DonationSummaryCardProps {
  summary: UserDonationSummary;
}

export function DonationSummaryCard({ summary }: DonationSummaryCardProps) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(HIDE_SUMMARY_STORAGE_KEY) === "1") {
        setHidden(true);
      }
    } catch {
      // Abaikan jika storage tidak tersedia (private mode).
    }
  }, []);

  function toggleHidden() {
    setHidden((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(HIDE_SUMMARY_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Abaikan error akses storage.
      }
      return next;
    });
  }

  return (
    <Card className="border-emerald-200 bg-gradient-to-br from-emerald-600 to-emerald-700 text-white shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-emerald-100">
            Total Donasi Anda
          </p>
          <p className="mt-1 text-2xl font-bold tracking-tight">
            {hidden ? MASKED_AMOUNT : formatRupiah(summary.donationPaidTotal)}
          </p>
        </div>
        <button
          type="button"
          onClick={toggleHidden}
          aria-pressed={hidden}
          aria-label={hidden ? "Tampilkan nominal donasi" : "Sembunyikan nominal donasi"}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {hidden ? (
            <Eye className="h-5 w-5" aria-hidden="true" />
          ) : (
            <EyeOff className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/20 pt-3 text-xs">
        <div>
          <p className="text-emerald-100">Total Zakat</p>
          <p className="mt-0.5 text-sm font-semibold text-white">
            {hidden ? MASKED_AMOUNT : formatRupiah(summary.zakatPaidTotal)}
          </p>
        </div>
        <div>
          <p className="text-emerald-100">Donasi Terakhir</p>
          <p className="mt-0.5 text-sm font-semibold text-white">
            {summary.lastDonationAt
              ? formatDate(summary.lastDonationAt, "short")
              : "Belum ada donasi"}
          </p>
        </div>
      </div>
    </Card>
  );
}
