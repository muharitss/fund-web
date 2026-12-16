import "server-only";
import { DonationStatus, PaymentProvider } from "@prisma/client";
import { FIDYAH_KAFARAT_LABELS, ZAKAT_TYPE_LABELS } from "@/config/zakat";
import { prisma } from "@/lib/db/prisma";
import {
  getPaymentGateway,
  MidtransConfigError,
  PaymentGatewayError,
  type PaymentGateway,
} from "@/lib/midtrans";
import { createSnapRequestSchema } from "@/lib/validations/donation";

export interface DonationForSnap {
  id: string;
  orderId: string;
  amount: { toString(): string };
  status: DonationStatus;
  donorName: string;
  donorEmail: string | null;
  donorPhone: string | null;
  program: { title: string };
  payment: {
    id: string;
    snapToken: string | null;
    expiresAt: Date | null;
  } | null;
}

export interface SnapOrderTarget {
  entityType: "DONATION" | "ZAKAT" | "FIDYAH_KAFARAT";
  id: string;
  orderId: string;
  amount: { toString(): string };
  status: DonationStatus;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  itemName: string;
  payment: {
    id: string;
    snapToken: string | null;
    expiresAt: Date | null;
  } | null;
}

export interface CreateSnapRepository {
  findDonation?(query: {
    donationId?: string;
    orderId?: string;
  }): Promise<DonationForSnap | null>;
  findOrder?(query: {
    donationId?: string;
    zakatTransactionId?: string;
    fidyahTransactionId?: string;
    orderId?: string;
  }): Promise<SnapOrderTarget | null>;
  savePaymentSnap(input: {
    donationId?: string;
    zakatTransactionId?: string;
    fidyahTransactionId?: string;
    orderId: string;
    grossAmount: string;
    snapToken: string;
    redirectUrl: string;
    expiresAt: Date;
  }): Promise<void>;
}

const prismaRepo: CreateSnapRepository = {
  async findOrder({
    donationId,
    zakatTransactionId,
    fidyahTransactionId,
    orderId,
  }) {
    if (fidyahTransactionId || orderId?.startsWith("FDY-")) {
      const fidyah = await prisma.fidyahKafaratTransaction.findFirst({
        where: fidyahTransactionId
          ? { id: fidyahTransactionId }
          : { orderId },
        select: {
          id: true,
          orderId: true,
          amount: true,
          status: true,
          type: true,
          payerName: true,
          payerEmail: true,
          payerPhone: true,
          payment: {
            select: { id: true, snapToken: true, expiresAt: true },
          },
        },
      });
      if (fidyah) {
        return {
          entityType: "FIDYAH_KAFARAT",
          id: fidyah.id,
          orderId: fidyah.orderId,
          amount: fidyah.amount,
          status: fidyah.status,
          customerName: fidyah.payerName,
          customerEmail: fidyah.payerEmail,
          customerPhone: fidyah.payerPhone,
          itemName: FIDYAH_KAFARAT_LABELS[fidyah.type],
          payment: fidyah.payment,
        };
      }
      if (fidyahTransactionId) return null;
    }

    if (zakatTransactionId || orderId?.startsWith("ZKT-")) {
      const zakat = await prisma.zakatTransaction.findFirst({
        where: zakatTransactionId
          ? { id: zakatTransactionId }
          : { orderId },
        select: {
          id: true,
          orderId: true,
          amount: true,
          status: true,
          zakatType: true,
          muzakkiName: true,
          muzakkiEmail: true,
          muzakkiPhone: true,
          payment: {
            select: { id: true, snapToken: true, expiresAt: true },
          },
        },
      });
      if (zakat) {
        return {
          entityType: "ZAKAT",
          id: zakat.id,
          orderId: zakat.orderId,
          amount: zakat.amount,
          status: zakat.status,
          customerName: zakat.muzakkiName,
          customerEmail: zakat.muzakkiEmail,
          customerPhone: zakat.muzakkiPhone,
          itemName: ZAKAT_TYPE_LABELS[zakat.zakatType],
          payment: zakat.payment,
        };
      }
      if (zakatTransactionId) return null;
    }

    const donation = await prisma.donation.findFirst({
      where: donationId ? { id: donationId } : { orderId },
      select: {
        id: true,
        orderId: true,
        amount: true,
        status: true,
        donorName: true,
        donorEmail: true,
        donorPhone: true,
        program: { select: { title: true } },
        payment: {
          select: { id: true, snapToken: true, expiresAt: true },
        },
      },
    });
    if (donation) {
      return {
        entityType: "DONATION",
        id: donation.id,
        orderId: donation.orderId,
        amount: donation.amount,
        status: donation.status,
        customerName: donation.donorName,
        customerEmail: donation.donorEmail,
        customerPhone: donation.donorPhone,
        itemName: donation.program.title,
        payment: donation.payment,
      };
    }

    if (orderId) {
      const zakat = await prisma.zakatTransaction.findUnique({
        where: { orderId },
        select: {
          id: true,
          orderId: true,
          amount: true,
          status: true,
          zakatType: true,
          muzakkiName: true,
          muzakkiEmail: true,
          muzakkiPhone: true,
          payment: {
            select: { id: true, snapToken: true, expiresAt: true },
          },
        },
      });
      if (zakat) {
        return {
          entityType: "ZAKAT",
          id: zakat.id,
          orderId: zakat.orderId,
          amount: zakat.amount,
          status: zakat.status,
          customerName: zakat.muzakkiName,
          customerEmail: zakat.muzakkiEmail,
          customerPhone: zakat.muzakkiPhone,
          itemName: ZAKAT_TYPE_LABELS[zakat.zakatType],
          payment: zakat.payment,
        };
      }
    }

    return null;
  },
  savePaymentSnap: (input) =>
    prisma.paymentTransaction
      .upsert({
        where: { orderId: input.orderId },
        create: {
          orderId: input.orderId,
          provider: PaymentProvider.MIDTRANS,
          donationId: input.donationId ?? null,
          zakatTransactionId: input.zakatTransactionId ?? null,
          fidyahTransactionId: input.fidyahTransactionId ?? null,
          grossAmount: input.grossAmount,
          currency: "IDR",
          snapToken: input.snapToken,
          redirectUrl: input.redirectUrl,
          status: DonationStatus.PENDING,
          expiresAt: input.expiresAt,
        },
        update: {
          snapToken: input.snapToken,
          redirectUrl: input.redirectUrl,
          expiresAt: input.expiresAt,
        },
      })
      .then(() => undefined),
};

export interface CreateSnapDeps {
  repo?: CreateSnapRepository;
  gateway?: PaymentGateway;
  now?: () => Date;
}

export type CreateSnapResult =
  | { ok: true; snapToken: string }
  | { ok: false; statusCode: 400 | 404 | 409 | 500 | 502; message: string };

async function resolveTarget(
  repo: CreateSnapRepository,
  query: {
    donationId?: string;
    zakatTransactionId?: string;
    fidyahTransactionId?: string;
    orderId?: string;
  },
): Promise<SnapOrderTarget | null> {
  if (repo.findOrder) {
    return repo.findOrder(query);
  }
  if (repo.findDonation && !query.zakatTransactionId) {
    const d = await repo.findDonation({
      donationId: query.donationId,
      orderId: query.orderId,
    });
    if (!d) return null;
    return {
      entityType: "DONATION",
      id: d.id,
      orderId: d.orderId,
      amount: d.amount,
      status: d.status,
      customerName: d.donorName,
      customerEmail: d.donorEmail,
      customerPhone: d.donorPhone,
      itemName: d.program.title,
      payment: d.payment,
    };
  }
  return null;
}

export async function createSnapForOrder(
  rawInput: unknown,
  deps: CreateSnapDeps = {},
): Promise<CreateSnapResult> {
  const parsed = createSnapRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: "Permintaan token pembayaran tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const now = (deps.now ?? (() => new Date()))();
  const target = await resolveTarget(repo, parsed.data);

  if (!target) {
    return {
      ok: false,
      statusCode: 404,
      message: "Transaksi tidak ditemukan.",
    };
  }

  if (target.status !== DonationStatus.PENDING) {
    return {
      ok: false,
      statusCode: 409,
      message: "Transaksi tidak lagi dalam status menunggu pembayaran.",
    };
  }

  if (target.payment?.snapToken) {
    if (!target.payment.expiresAt || target.payment.expiresAt > now) {
      return { ok: true, snapToken: target.payment.snapToken };
    }
    return {
      ok: false,
      statusCode: 409,
      message: "Sesi pembayaran telah kedaluwarsa. Silakan buat transaksi baru.",
    };
  }

  let gateway: PaymentGateway;
  try {
    gateway = deps.gateway ?? getPaymentGateway();
  } catch (error) {
    if (error instanceof MidtransConfigError) {
      return {
        ok: false,
        statusCode: 500,
        message: "Layanan pembayaran belum dikonfigurasi.",
      };
    }
    throw error;
  }

  const grossAmountNumber = Math.round(Number(target.amount.toString()));
  if (!Number.isFinite(grossAmountNumber) || grossAmountNumber <= 0) {
    return {
      ok: false,
      statusCode: 400,
      message: "Nominal transaksi tidak valid.",
    };
  }

  try {
    const snap = await gateway.createSnapTransaction({
      orderId: target.orderId,
      grossAmount: grossAmountNumber,
      itemName: target.itemName,
      customer: {
        firstName: target.customerName,
        email: target.customerEmail,
        phone: target.customerPhone,
      },
    });

    await repo.savePaymentSnap({
      ...(target.entityType === "DONATION"
        ? { donationId: target.id }
        : target.entityType === "FIDYAH_KAFARAT"
          ? { fidyahTransactionId: target.id }
          : { zakatTransactionId: target.id }),
      orderId: target.orderId,
      grossAmount: target.amount.toString(),
      snapToken: snap.token,
      redirectUrl: snap.redirectUrl,
      expiresAt: snap.expiresAt,
    });

    return { ok: true, snapToken: snap.token };
  } catch (error) {
    if (error instanceof PaymentGatewayError) {
      return {
        ok: false,
        statusCode: 502,
        message: "Gagal terhubung ke gateway pembayaran. Silakan coba lagi.",
      };
    }
    throw error;
  }
}

export const createSnapForDonation = createSnapForOrder;
