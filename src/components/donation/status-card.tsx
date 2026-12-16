"use client";

import Link from "next/link";
import type { DonationStatus } from "@prisma/client";
import { PaymentStatusCard } from "@/components/shared/payment-status-card";
import { ReceiptDownloadAction } from "@/components/shared/receipt-download-action";
import { ShareButton } from "@/components/shared/share-button";

export interface StatusCardProps {
  donation: {
    orderId: string;
    programId: string;
    programSlug: string;
    programTitle: string;
    isWakaf?: boolean;
    hasWakafPledge?: boolean;
    amount: string;
    status: DonationStatus;
    paymentType: string | null;
    createdAt: string;
    paidAt: string | null;
    expiresAt: string | null;
    snapToken: string | null;
  };
  canDirectDownloadReceipt?: boolean;
  nowIso?: string;
  midtransClientKey?: string;
  midtransIsProduction: boolean;
  isDevMockMode: boolean;
}

export function StatusCard({
  donation,
  canDirectDownloadReceipt = false,
  nowIso,
  midtransClientKey,
  midtransIsProduction,
  isDevMockMode,
}: StatusCardProps) {
  return (
    <PaymentStatusCard
      orderId={donation.orderId}
      amount={donation.amount}
      status={donation.status}
      paymentType={donation.paymentType}
      createdAt={donation.createdAt}
      paidAt={donation.paidAt}
      expiresAt={donation.expiresAt}
      snapToken={donation.snapToken}
      nowIso={nowIso}
      paidHeading="Jazakumullahu Khairan"
      pendingHeading="Status Transaksi Donasi"
      detailRows={[
        { label: "Program", value: donation.programTitle },
        ...(donation.isWakaf
          ? [
              {
                label: "Ikrar Wakaf",
                value: donation.hasWakafPledge
                  ? "Tercatat (Wakaf Digital)"
                  : "Wakaf Digital",
              },
            ]
          : []),
      ]}
      paidActions={
        <div className="flex flex-col gap-2 pt-1">
          <ReceiptDownloadAction
            orderId={donation.orderId}
            kind="DONATION"
            isWakaf={donation.isWakaf}
            canDirectDownload={canDirectDownloadReceipt}
          />
          <Link
            href={`/program/${donation.programSlug}`}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Kembali ke Program
          </Link>
          <ShareButton
            title={donation.programTitle}
            path={`/program/${donation.programSlug}`}
            className="w-full"
          />
        </div>
      }
      terminalActions={
        <div className="flex flex-col gap-2 pt-1">
          <Link
            href={`/donasi/${donation.programId}`}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Donasi Lagi
          </Link>
          <Link
            href={`/program/${donation.programSlug}`}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-white px-4 text-sm font-semibold text-ink-900 hover:bg-slate-50"
          >
            Lihat Program
          </Link>
        </div>
      }
      midtransClientKey={midtransClientKey}
      midtransIsProduction={midtransIsProduction}
      isDevMockMode={isDevMockMode}
    />
  );
}
