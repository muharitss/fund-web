import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { PaymentStatusCard } from "@/components/shared/payment-status-card";
import { ZakatStatusCard } from "@/components/zakat/zakat-status-card";
import { isMidtransConfigured } from "@/config/env";
import { FIDYAH_KAFARAT_LABELS } from "@/config/zakat";
import { getZakatStatusByOrderId } from "@/features/zakat/services/get-zakat-status";
import { getCurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

interface ZakatStatusPageProps {
  params: Promise<{ orderId: string }>;
}

export const metadata: Metadata = {
  title: "Status Zakat & Fidyah",
};

export default async function ZakatStatusPage({
  params,
}: ZakatStatusPageProps) {
  const { orderId } = await params;
  const record = await getZakatStatusByOrderId(orderId);
  if (!record) {
    notFound();
  }

  const midtransIsProduction =
    process.env.MIDTRANS_IS_PRODUCTION?.trim().toLowerCase() === "true" ||
    process.env.MIDTRANS_IS_PRODUCTION?.trim() === "1";

  const isDevMockMode =
    process.env.NODE_ENV !== "production" && !isMidtransConfigured();

  const currentUser = await getCurrentUser();

  if (record.kind === "FIDYAH_KAFARAT") {
    return (
      <div className="px-4 py-6">
        <PaymentStatusCard
          orderId={record.orderId}
          amount={record.amount}
          status={record.status}
          paymentType={record.paymentType}
          createdAt={record.createdAt.toISOString()}
          paidAt={record.paidAt ? record.paidAt.toISOString() : null}
          expiresAt={record.expiresAt ? record.expiresAt.toISOString() : null}
          snapToken={record.snapToken}
          nowIso={new Date().toISOString()}
          paidHeading={`Semoga Allah Menerima ${FIDYAH_KAFARAT_LABELS[record.fidyahType]} Anda`}
          pendingHeading={`Status Pembayaran ${FIDYAH_KAFARAT_LABELS[record.fidyahType]}`}
          paidDescription="Pembayaran telah diterima dan dicatat terpisah pada pos dana Fidyah & Kafarat untuk fakir miskin."
          detailRows={[
            { label: "Order ID", value: record.orderId, mono: true },
            { label: "Jenis", value: FIDYAH_KAFARAT_LABELS[record.fidyahType] },
          ]}
          paidActions={
            <Link
              href="/zakat?tab=fidyah"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Kembali ke Layanan Fidyah &amp; Kafarat
            </Link>
          }
          terminalActions={
            <Link
              href="/zakat?tab=fidyah"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Hitung &amp; Tunaikan Lagi
            </Link>
          }
          midtransClientKey={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim()}
          midtransIsProduction={midtransIsProduction}
          isDevMockMode={isDevMockMode}
        />
      </div>
    );
  }

  const canDirectDownloadReceipt = currentUser
    ? currentUser.role === Role.ADMIN ||
      (await prisma.zakatTransaction.count({
        where: { orderId: record.orderId, userId: currentUser.id },
      })) > 0
    : false;

  return (
    <div className="px-4 py-6">
      <ZakatStatusCard
        canDirectDownloadReceipt={canDirectDownloadReceipt}
        zakat={{
          orderId: record.orderId,
          zakatType: record.zakatType,
          amount: record.amount,
          status: record.status,
          paymentType: record.paymentType,
          createdAt: record.createdAt.toISOString(),
          paidAt: record.paidAt ? record.paidAt.toISOString() : null,
          expiresAt: record.expiresAt ? record.expiresAt.toISOString() : null,
          snapToken: record.snapToken,
        }}
        nowIso={new Date().toISOString()}
        midtransClientKey={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim()}
        midtransIsProduction={midtransIsProduction}
        isDevMockMode={isDevMockMode}
      />
    </div>
  );
}
