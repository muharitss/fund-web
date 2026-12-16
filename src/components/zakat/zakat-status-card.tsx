"use client";

import Link from "next/link";
import type { DonationStatus, ZakatType } from "@prisma/client";
import { PaymentStatusCard } from "@/components/shared/payment-status-card";
import { ReceiptDownloadAction } from "@/components/shared/receipt-download-action";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";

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
  canDirectDownloadReceipt?: boolean;
  nowIso?: string;
  midtransClientKey?: string;
  midtransIsProduction: boolean;
  isDevMockMode: boolean;
}

export function ZakatStatusCard({
  zakat,
  canDirectDownloadReceipt = false,
  nowIso,
  midtransClientKey,
  midtransIsProduction,
  isDevMockMode,
}: ZakatStatusCardProps) {
  return (
    <PaymentStatusCard
      orderId={zakat.orderId}
      amount={zakat.amount}
      status={zakat.status}
      paymentType={zakat.paymentType}
      createdAt={zakat.createdAt}
      paidAt={zakat.paidAt}
      expiresAt={zakat.expiresAt}
      snapToken={zakat.snapToken}
      nowIso={nowIso}
      paidHeading="Semoga Allah Menerima Zakat Anda"
      pendingHeading="Status Pembayaran Zakat"
      paidDescription="Terima kasih, pembayaran zakat Anda telah kami terima dan dicatat terpisah."
      detailRows={[
        { label: "Order ID", value: zakat.orderId, mono: true },
        { label: "Jenis Zakat", value: ZAKAT_TYPE_LABELS[zakat.zakatType] },
      ]}
      paidActions={
        <div className="flex flex-col gap-2 pt-1">
          <ReceiptDownloadAction
            orderId={zakat.orderId}
            kind="ZAKAT"
            canDirectDownload={canDirectDownloadReceipt}
          />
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
      }
      terminalActions={
        <Link
          href="/zakat"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          Hitung &amp; Tunaikan Lagi
        </Link>
      }
      midtransClientKey={midtransClientKey}
      midtransIsProduction={midtransIsProduction}
      isDevMockMode={isDevMockMode}
    />
  );
}
