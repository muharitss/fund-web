import type { Metadata } from "next";
import { AccountHeader } from "@/components/account/account-header";
import { CategoryGrid } from "@/components/account/category-grid";
import { DonationSummaryCard } from "@/components/account/donation-summary-card";
import { FloatingActions } from "@/components/account/floating-actions";
import { GuestState } from "@/components/account/guest-state";
import { RecentActivity } from "@/components/account/recent-activity";
import { RecommendedPrograms } from "@/components/account/recommended-programs";
import { AccountStats } from "@/components/account/stats";
import { getAccountDashboardData } from "@/features/account/services/get-account-dashboard";
import { getCurrentUser } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Akun",
  description: "Kelola akun dan pantau riwayat kebaikan Anda.",
};

export default async function AkunLandingPage() {
  const currentUser = await getCurrentUser();
  const data = await getAccountDashboardData(currentUser);

  if (data.kind === "guest") {
    return (
      <div className="px-4 py-6">
        <GuestState />
        <FloatingActions whatsappHref={data.whatsappHref} />
      </div>
    );
  }

  return (
    <div className="space-y-5 px-4 py-4">
      <AccountHeader user={data.user} roleShortcuts={data.roleShortcuts} />
      <DonationSummaryCard summary={data.summary} />
      <CategoryGrid />
      <AccountStats
        donationPaidCount={data.summary.donationPaidCount}
        supportedProgramsCount={data.summary.supportedProgramsCount}
      />
      <RecentActivity items={data.recentActivity} />
      <RecommendedPrograms items={data.recommendations} />
      <FloatingActions whatsappHref={data.whatsappHref} />
    </div>
  );
}
