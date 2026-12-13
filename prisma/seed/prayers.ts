import { DonationStatus, PrayerStatus, type PrismaClient } from "@prisma/client";
import type { SeededDonationRef } from "./donations";

export async function seedPrayers(
  prisma: PrismaClient,
  anchor: Date,
  donations: SeededDonationRef[],
  adminId: string,
): Promise<void> {
  const paidWithMsg = donations.filter(
    (d) => d.status === DonationStatus.PAID && Boolean(d.message),
  );
  const pendingOrFailedWithMsg = donations.filter(
    (d) => d.status !== DonationStatus.PAID && Boolean(d.message),
  );

  // Minimal 20 doa: 16 APPROVED (semua PAID), 5 PENDING, 3 REJECTED.
  const approvedTargets = paidWithMsg.slice(0, 16);
  const pendingTargets = [
    ...paidWithMsg.slice(16, 18),
    ...pendingOrFailedWithMsg.slice(0, 3),
  ];
  const rejectedTargets = [
    ...paidWithMsg.slice(18, 20),
    ...pendingOrFailedWithMsg.slice(3, 4),
  ];

  const plan: Array<{
    donation: SeededDonationRef;
    status: PrayerStatus;
    rejectionReason: string | null;
  }> = [
    ...approvedTargets.map((donation) => ({
      donation,
      status: PrayerStatus.APPROVED,
      rejectionReason: null,
    })),
    ...pendingTargets.map((donation) => ({
      donation,
      status: PrayerStatus.PENDING,
      rejectionReason: null,
    })),
    ...rejectedTargets.map((donation) => ({
      donation,
      status: PrayerStatus.REJECTED,
      rejectionReason: "Contoh moderasi doa ditolak oleh admin (data demo).",
    })),
  ];

  for (const item of plan) {
    const isModerated = item.status !== PrayerStatus.PENDING;
    await prisma.donationPrayer.upsert({
      where: { donationId: item.donation.id },
      update: {
        programId: item.donation.programId,
        displayName: item.donation.donorName,
        isAnonymous: item.donation.isAnonymous,
        message:
          item.donation.message ??
          "Semoga program ini membawa keberkahan dan manfaat luas.",
        status: item.status,
        rejectionReason: item.rejectionReason,
        moderatedById: isModerated ? adminId : null,
        moderatedAt: isModerated ? anchor : null,
      },
      create: {
        programId: item.donation.programId,
        donationId: item.donation.id,
        displayName: item.donation.donorName,
        isAnonymous: item.donation.isAnonymous,
        message:
          item.donation.message ??
          "Semoga program ini membawa keberkahan dan manfaat luas.",
        status: item.status,
        rejectionReason: item.rejectionReason,
        moderatedById: isModerated ? adminId : null,
        moderatedAt: isModerated ? anchor : null,
        createdAt: item.donation.createdAt,
      },
    });
  }
}
