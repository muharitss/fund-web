import "server-only";
import type { DonationStatus, FidyahKafaratType, ZakatType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isValidFidyahOrderId, isValidZakatOrderId } from "@/lib/utils/order-id";

export type PublicZakatOrFidyahStatusDTO =
  | {
      kind: "ZAKAT";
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
  | {
      kind: "FIDYAH_KAFARAT";
      orderId: string;
      fidyahType: FidyahKafaratType;
      amount: string;
      status: DonationStatus;
      paymentType: string | null;
      createdAt: Date;
      paidAt: Date | null;
      expiresAt: Date | null;
      snapToken: string | null;
    };

const DEMO_ZAKAT_ORDER_ID_PATTERN = /^DEMOZKT-\d{8}-[A-Z0-9]{4,16}$/;

/**
 * Ambil ringkasan status transaksi zakat atau fidyah/kafarat publik berdasarkan orderId.
 * Tidak mengembalikan PII muzakki/penunai.
 */
export async function getZakatStatusByOrderId(
  orderId: string,
): Promise<PublicZakatOrFidyahStatusDTO | null> {
  if (isValidFidyahOrderId(orderId)) {
    const row = await prisma.fidyahKafaratTransaction.findUnique({
      where: { orderId },
      select: {
        orderId: true,
        type: true,
        amount: true,
        status: true,
        createdAt: true,
        paidAt: true,
        payment: {
          select: { paymentType: true, expiresAt: true, snapToken: true },
        },
      },
    });
    if (!row) return null;
    return {
      kind: "FIDYAH_KAFARAT",
      orderId: row.orderId,
      fidyahType: row.type,
      amount: row.amount.toString(),
      status: row.status,
      paymentType: row.payment?.paymentType ?? null,
      createdAt: row.createdAt,
      paidAt: row.paidAt,
      expiresAt: row.payment?.expiresAt ?? null,
      snapToken: row.payment?.snapToken ?? null,
    };
  }

  const isAllowedDemoOrder =
    process.env.NODE_ENV !== "production" &&
    DEMO_ZAKAT_ORDER_ID_PATTERN.test(orderId);
  if (!isValidZakatOrderId(orderId) && !isAllowedDemoOrder) {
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
    kind: "ZAKAT",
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
