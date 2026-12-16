import "server-only";
import {
  ProgramCategoryType,
  type DonationStatus,
  type PrayerStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface UserDonationDetailDTO {
  id: string;
  orderId: string;
  amount: string;
  status: DonationStatus;
  donorName: string;
  onBehalfOf: string | null;
  isAnonymous: boolean;
  message: string | null;
  isWakaf: boolean;
  wakafPledgeText: string | null;
  wakafAcceptedAt: Date | null;
  prayerStatus: PrayerStatus | null;
  paymentType: string | null;
  createdAt: Date;
  paidAt: Date | null;
  program: {
    id: string;
    slug: string;
    title: string;
  };
}

export interface GetUserDonationRepository {
  findByIdForUser(
    userId: string,
    donationId: string,
  ): Promise<{
    id: string;
    orderId: string;
    amount: { toString(): string };
    status: DonationStatus;
    donorName: string;
    onBehalfOf: string | null;
    isAnonymous: boolean;
    message: string | null;
    createdAt: Date;
    paidAt: Date | null;
    wakafPledgeText?: string | null;
    wakafAcceptedAt?: Date | null;
    program: {
      id: string;
      slug: string;
      title: string;
      category?: { type: ProgramCategoryType } | null;
    };
    payment: { paymentType: string | null } | null;
    prayer: { status: PrayerStatus } | null;
  } | null>;
}

const prismaRepo: GetUserDonationRepository = {
  findByIdForUser: (userId, donationId) =>
    prisma.donation.findFirst({
      where: {
        id: donationId,
        userId,
      },
      select: {
        id: true,
        orderId: true,
        amount: true,
        status: true,
        donorName: true,
        onBehalfOf: true,
        isAnonymous: true,
        message: true,
        createdAt: true,
        paidAt: true,
        wakafPledgeText: true,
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
          select: { paymentType: true },
        },
        prayer: {
          select: { status: true },
        },
      },
    }),
};

export async function getUserDonation(
  userId: string,
  donationId: string,
  repo: GetUserDonationRepository = prismaRepo,
): Promise<UserDonationDetailDTO | null> {
  const cleanUserId = userId.trim();
  const cleanDonationId = donationId.trim();
  if (!cleanUserId || !cleanDonationId) return null;

  const row = await repo.findByIdForUser(cleanUserId, cleanDonationId);
  if (!row) return null;

  return {
    id: row.id,
    orderId: row.orderId,
    amount: row.amount.toString(),
    status: row.status,
    donorName: row.donorName,
    onBehalfOf: row.onBehalfOf,
    isAnonymous: row.isAnonymous,
    message: row.message,
    isWakaf: row.program.category?.type === ProgramCategoryType.WAKAF,
    wakafPledgeText: row.wakafPledgeText ?? null,
    wakafAcceptedAt: row.wakafAcceptedAt ?? null,
    prayerStatus: row.prayer?.status ?? null,
    paymentType: row.payment?.paymentType ?? null,
    createdAt: row.createdAt,
    paidAt: row.paidAt,
    program: row.program,
  };
}
