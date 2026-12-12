import type { DonationStatus, PrayerStatus } from "@prisma/client";
import type { BadgeVariant } from "@/components/ui/badge";

/** Batas nominal donasi per transaksi dalam Rupiah (dapat disesuaikan). */
export const DONATION_MIN_AMOUNT = 10_000;
export const DONATION_MAX_AMOUNT = 100_000_000;

export const DONATION_PRESET_AMOUNTS = [
  10_000,
  25_000,
  50_000,
  100_000,
  250_000,
  500_000,
] as const;

export const DONATION_MESSAGE_MAX_LENGTH = 300;

export const DONATION_STATUS_META: Record<
  DonationStatus,
  { label: string; variant: BadgeVariant; description: string }
> = {
  PENDING: {
    label: "Menunggu Pembayaran",
    variant: "warning",
    description: "Silakan selesaikan pembayaran sebelum batas waktu berakhir.",
  },
  PAID: {
    label: "Berhasil",
    variant: "success",
    description: "Terima kasih, donasi Anda telah kami terima.",
  },
  FAILED: {
    label: "Gagal",
    variant: "danger",
    description: "Pembayaran tidak dapat diproses. Anda dapat mencoba kembali.",
  },
  EXPIRED: {
    label: "Kedaluwarsa",
    variant: "neutral",
    description: "Batas waktu pembayaran telah berakhir.",
  },
  CANCELLED: {
    label: "Dibatalkan",
    variant: "neutral",
    description: "Transaksi pembayaran telah dibatalkan.",
  },
  REFUNDED: {
    label: "Dikembalikan",
    variant: "neutral",
    description: "Dana transaksi telah dikembalikan.",
  },
};

export const PRAYER_STATUS_META: Record<
  PrayerStatus,
  { label: string; variant: BadgeVariant }
> = {
  PENDING: { label: "Menunggu moderasi", variant: "warning" },
  APPROVED: { label: "Ditampilkan", variant: "success" },
  REJECTED: { label: "Tidak ditampilkan", variant: "neutral" },
};

export function getMidtransSnapScriptUrl(isProduction: boolean): string {
  return isProduction
    ? "https://app.midtrans.com/snap/snap.js"
    : "https://app.sandbox.midtrans.com/snap/snap.js";
}
