import "server-only";
import { DonationStatus, PaymentProvider } from "@prisma/client";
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

export interface CreateSnapRepository {
  findDonation(query: {
    donationId?: string;
    orderId?: string;
  }): Promise<DonationForSnap | null>;
  savePaymentSnap(input: {
    donationId: string;
    orderId: string;
    grossAmount: string;
    snapToken: string;
    redirectUrl: string;
    expiresAt: Date;
  }): Promise<void>;
}

const prismaRepo: CreateSnapRepository = {
  findDonation: ({ donationId, orderId }) =>
    prisma.donation.findFirst({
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
    }),
  savePaymentSnap: (input) =>
    prisma.paymentTransaction
      .upsert({
        where: { orderId: input.orderId },
        create: {
          orderId: input.orderId,
          provider: PaymentProvider.MIDTRANS,
          donationId: input.donationId,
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

export async function createSnapForDonation(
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
  const donation = await repo.findDonation(parsed.data);

  if (!donation) {
    return {
      ok: false,
      statusCode: 404,
      message: "Transaksi donasi tidak ditemukan.",
    };
  }

  if (donation.status !== DonationStatus.PENDING) {
    return {
      ok: false,
      statusCode: 409,
      message: "Transaksi tidak lagi dalam status menunggu pembayaran.",
    };
  }

  if (
    donation.payment?.snapToken &&
    (!donation.payment.expiresAt || donation.payment.expiresAt > now)
  ) {
    return { ok: true, snapToken: donation.payment.snapToken };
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

  const grossAmountNumber = Math.round(Number(donation.amount.toString()));
  if (!Number.isFinite(grossAmountNumber) || grossAmountNumber <= 0) {
    return {
      ok: false,
      statusCode: 400,
      message: "Nominal transaksi tidak valid.",
    };
  }

  try {
    const snap = await gateway.createSnapTransaction({
      orderId: donation.orderId,
      grossAmount: grossAmountNumber,
      itemName: donation.program.title,
      customer: {
        firstName: donation.donorName,
        email: donation.donorEmail,
        phone: donation.donorPhone,
      },
    });

    await repo.savePaymentSnap({
      donationId: donation.id,
      orderId: donation.orderId,
      grossAmount: donation.amount.toString(),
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
