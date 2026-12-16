import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { StatusCard } from "@/components/donation/status-card";
import { isMidtransConfigured } from "@/config/env";
import { getDonationStatusByOrderId } from "@/features/donations/services/get-donation-status";
import { getCurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

interface DonationStatusPageProps {
  params: Promise<{ orderId: string }>;
}

export const metadata: Metadata = {
  title: "Status Donasi",
};

export default async function DonationStatusPage({
  params,
}: DonationStatusPageProps) {
  const { orderId } = await params;
  const [donation, currentUser] = await Promise.all([
    getDonationStatusByOrderId(orderId),
    getCurrentUser(),
  ]);
  if (!donation) {
    notFound();
  }

  const midtransIsProduction =
    process.env.MIDTRANS_IS_PRODUCTION?.trim().toLowerCase() === "true" ||
    process.env.MIDTRANS_IS_PRODUCTION?.trim() === "1";

  const isDevMockMode =
    process.env.NODE_ENV !== "production" && !isMidtransConfigured();

  const canDirectDownloadReceipt = currentUser
    ? currentUser.role === Role.ADMIN ||
      (await prisma.donation.count({
        where: { orderId: donation.orderId, userId: currentUser.id },
      })) > 0
    : false;

  return (
    <div className="px-4 py-6">
      <StatusCard
        canDirectDownloadReceipt={canDirectDownloadReceipt}
        donation={{
          orderId: donation.orderId,
          programId: donation.programId,
          programSlug: donation.programSlug,
          programTitle: donation.programTitle,
          isWakaf: donation.isWakaf,
          hasWakafPledge: donation.hasWakafPledge,
          amount: donation.amount,
          status: donation.status,
          paymentType: donation.paymentType,
          createdAt: donation.createdAt.toISOString(),
          paidAt: donation.paidAt ? donation.paidAt.toISOString() : null,
          expiresAt: donation.expiresAt
            ? donation.expiresAt.toISOString()
            : null,
          snapToken: donation.snapToken,
        }}
        nowIso={new Date().toISOString()}
        midtransClientKey={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim()}
        midtransIsProduction={midtransIsProduction}
        isDevMockMode={isDevMockMode}
      />
    </div>
  );
}
