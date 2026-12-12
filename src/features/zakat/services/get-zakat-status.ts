import "server-only";
import type { DonationStatus, ZakatType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isValidZakatOrderId } from "@/lib/utils/order-id";

export interface PublicZakatStatusDTO {
  orderId: string;
  zakatType: ZakatType;
  amount: string;
  status: DonationStatus;
  paymentType: string | null;
  createdAt: Date;
  paidAt: Date | null;
  expiresAt: Date | null;
  snapToken: string | null;
}

/**
 * Ambil ringkasan status transaksi zakat publik berdasarkan orderId.
 * Tidak mengembalikan PII muzakki (email, telepon, snapshot input pribadi).
 */
export async function getZakatStatusByOrderId(
  orderId: string,
): Promise<PublicZakatStatusDTO | null> {
  if (!isValidZakatOrderId(orderId)) {
    return null;
  }

  const row = await prisma.zakatTransaction.findUnique({
    where: { orderId },
    select: {
      orderId: true,
      zakatType: true,
      amount: true,
      status: true,
      createdAt: true,
      paidAt: true,
      payment: {
        select: {
          paymentType: true,
          expiresAt: true,
          snapToken: true,
        },
      },
    },
  });

  if (!row) return null;

  return {
    orderId: row.orderId,
    zakatType: row.zakatType,
    amount: row.amount.toString(),
    status: row.status,
    paymentType: row.payment?.paymentType ?? null,
    createdAt: row.createdAt,
    paidAt: row.paidAt,
    expiresAt: row.payment?.expiresAt ?? null,
    snapToken: row.payment?.snapToken ?? null,
  };
}
