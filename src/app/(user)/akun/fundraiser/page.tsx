import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FundraiserApplicationView } from "@/components/fundraiser/fundraiser-application-view";
import { FundraiserDashboard } from "@/components/fundraiser/fundraiser-dashboard";
import { getFundraiserDashboard } from "@/features/fundraisers/services/get-fundraiser-stats";
import { requirePageUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Relawan Fundraiser",
};

export default async function AkunFundraiserPage() {
  const user = await requirePageUser("/akun/fundraiser");
  const dashboard = await getFundraiserDashboard(user.id);

  const latestApplication = dashboard
    ? null
    : await prisma.fundraiserApplication.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          userId: true,
          motivation: true,
          socialMediaUrl: true,
          status: true,
          rejectionReason: true,
          reviewedAt: true,
          createdAt: true,
        },
      });

  return (
    <div className="space-y-4 px-4 py-4">
      <Link
        href="/akun"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Akun</span>
      </Link>

      {dashboard ? (
        <FundraiserDashboard data={dashboard} />
      ) : (
        <FundraiserApplicationView latestApplication={latestApplication} />
      )}
    </div>
  );
}
