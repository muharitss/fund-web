import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ZakatStatusCard } from "@/components/zakat/zakat-status-card";
import { isMidtransConfigured } from "@/config/env";
import { getZakatStatusByOrderId } from "@/features/zakat/services/get-zakat-status";

export const dynamic = "force-dynamic";

interface ZakatStatusPageProps {
  params: Promise<{ orderId: string }>;
}

export const metadata: Metadata = {
  title: "Status Zakat",
};

export default async function ZakatStatusPage({
  params,
}: ZakatStatusPageProps) {
  const { orderId } = await params;
  const zakat = await getZakatStatusByOrderId(orderId);
  if (!zakat) {
    notFound();
  }

  const midtransIsProduction =
    process.env.MIDTRANS_IS_PRODUCTION?.trim().toLowerCase() === "true" ||
    process.env.MIDTRANS_IS_PRODUCTION?.trim() === "1";

  const isDevMockMode =
    process.env.NODE_ENV !== "production" && !isMidtransConfigured();

  return (
    <div className="px-4 py-6">
      <ZakatStatusCard
        zakat={{
          orderId: zakat.orderId,
          zakatType: zakat.zakatType,
          amount: zakat.amount,
          status: zakat.status,
          paymentType: zakat.paymentType,
          createdAt: zakat.createdAt.toISOString(),
          paidAt: zakat.paidAt ? zakat.paidAt.toISOString() : null,
          expiresAt: zakat.expiresAt ? zakat.expiresAt.toISOString() : null,
          snapToken: zakat.snapToken,
        }}
        nowIso={new Date().toISOString()}
        midtransClientKey={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim()}
        midtransIsProduction={midtransIsProduction}
        isDevMockMode={isDevMockMode}
      />
    </div>
  );
}
