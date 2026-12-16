import "server-only";
import { ProgramCategoryType, type DonationStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface PublicDonationStatusDTO {
  orderId: string;
  programId: string;
  programSlug: string;
  programTitle: string;
  isWakaf: boolean;
  hasWakafPledge: boolean;
  amount: string;
  status: DonationStatus;
  paymentType: string | null;
  createdAt: Date;
  paidAt: Date | null;
  expiresAt: Date | null;
  snapToken: string | null;
}

export async function getDonationStatusByOrderId(
  orderId: string,
): Promise<PublicDonationStatusDTO | null> {
  const trimmed = orderId.trim();
  if (!trimmed) return null;

  const donation = await prisma.donation.findUnique({
    where: { orderId: trimmed },
    select: {
      orderId: true,
      amount: true,
      status: true,
      createdAt: true,
      paidAt: true,
      wakafAcceptedAt: true,
      program: {
        select: {
          id: true,
          slug: true,
          title: true,
          category: { select: { type: true } },
        },
      },
      payment: {
        select: {
          paymentType: true,
          expiresAt: true,
          snapToken: true,
        },
      },
    },
  });

  if (!donation) return null;

  const isPending = donation.status === "PENDING";
  const now = new Date();
  const hasValidSnap =
    isPending &&
    donation.payment?.snapToken &&
    (!donation.payment.expiresAt || donation.payment.expiresAt > now);

  // Jangan pernah mengekspos nama, email, nomor HP, atau userId donor di halaman status publik.
  return {
    orderId: donation.orderId,
    programId: donation.program.id,
    programSlug: donation.program.slug,
    programTitle: donation.program.title,
    isWakaf: donation.program.category?.type === ProgramCategoryType.WAKAF,
    hasWakafPledge: Boolean(donation.wakafAcceptedAt),
    amount: donation.amount.toString(),
    status: donation.status,
    paymentType: donation.payment?.paymentType ?? null,
    createdAt: donation.createdAt,
    paidAt: donation.paidAt,
    expiresAt: isPending ? (donation.payment?.expiresAt ?? null) : null,
    snapToken: hasValidSnap ? (donation.payment?.snapToken ?? null) : null,
  };
}
