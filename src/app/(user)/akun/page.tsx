import type { Metadata } from "next";
import Link from "next/link";
import { OrganizerMemberStatus } from "@prisma/client";
import { BellRing, Bookmark } from "lucide-react";
import { AccountHeader } from "@/components/account/account-header";
import { CategoryGrid } from "@/components/account/category-grid";
import { DonationSummaryCard } from "@/components/account/donation-summary-card";
import { FloatingActions } from "@/components/account/floating-actions";
import { GuestState } from "@/components/account/guest-state";
import { NotificationsCard } from "@/components/account/notifications-card";
import { RecentActivity } from "@/components/account/recent-activity";
import { RecommendedPrograms } from "@/components/account/recommended-programs";
import { AccountStats } from "@/components/account/stats";
import { SiteFooter } from "@/components/public/site-footer";
import { Card } from "@/components/ui/card";
import { getAccountDashboardData } from "@/features/account/services/get-account-dashboard";
import { getSuggestedFaqs } from "@/features/ai-assistant/services/get-suggested-faqs";
import {
  getUnreadNotificationCount,
  listUserNotifications,
} from "@/features/notifications/services/notifications";
import { getSiteSettings } from "@/features/settings/services/get-site-settings";
import { getCurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Akun",
  description: "Kelola akun dan pantau riwayat kebaikan Anda.",
};

export default async function AkunLandingPage() {
  const currentUser = await getCurrentUser();
  const data = await getAccountDashboardData(currentUser);

  const suggestedFaqs = data.aiAvailable ? await getSuggestedFaqs(4) : [];

  if (data.kind === "guest") {
    return (
      <div className="px-4 py-6">
        <GuestState />
        <FloatingActions
          whatsappHref={data.whatsappHref}
          aiAvailable={data.aiAvailable}
          suggestedFaqs={suggestedFaqs}
        />
      </div>
    );
  }

  const [
    notifications,
    unreadCount,
    organizerProfile,
    teamMembership,
    fundraiserProfile,
    settings,
  ] = await Promise.all([
    listUserNotifications(data.user.id, 5),
    getUnreadNotificationCount(data.user.id),
    prisma.organizerProfile.findUnique({
      where: { userId: data.user.id },
      select: { verificationStatus: true },
    }),
    prisma.organizerMember.findFirst({
      where: {
        userId: data.user.id,
        status: {
          in: [OrganizerMemberStatus.ACTIVE, OrganizerMemberStatus.INVITED],
        },
      },
      orderBy: { createdAt: "desc" },
      select: { status: true },
    }),
    prisma.fundraiserProfile.findUnique({
      where: { userId: data.user.id },
      select: { id: true },
    }),
    getSiteSettings(),
  ]);

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 px-4 py-4">
        <AccountHeader user={data.user} roleShortcuts={data.roleShortcuts} />
        <NotificationsCard items={notifications} unreadCount={unreadCount} />
        <DonationSummaryCard summary={data.summary} />
        <CategoryGrid />
        <Link
          href="/akun/tersimpan"
          className="flex min-h-11 items-center justify-between rounded-xl border border-border-subtle bg-white px-4 py-3 text-sm font-semibold text-ink-900 hover:bg-slate-50"
        >
          <span className="inline-flex items-center gap-2.5">
            <Bookmark className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Program Tersimpan</span>
          </span>
          <span className="text-xs font-medium text-primary">Lihat →</span>
        </Link>
        <Link
          href="/akun/pengingat"
          className="flex min-h-11 items-center justify-between rounded-xl border border-border-subtle bg-white px-4 py-3 text-sm font-semibold text-ink-900 hover:bg-slate-50"
        >
          <span className="inline-flex items-center gap-2.5">
            <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Pengingat Sedekah &amp; Haul Zakat</span>
          </span>
          <span className="text-xs font-medium text-primary">Atur →</span>
        </Link>
        <Card className="grid grid-cols-2 gap-2 p-3">
          <Link
            href={
              organizerProfile
                ? "/organizer/profil"
                : teamMembership?.status === OrganizerMemberStatus.ACTIVE
                  ? "/organizer"
                  : teamMembership?.status === OrganizerMemberStatus.INVITED
                    ? "/organizer/tim"
                    : "/organizer/daftar"
            }
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-white px-3 text-center text-xs font-semibold text-ink-900 hover:bg-slate-50"
          >
            {organizerProfile
              ? "Profil Organizer"
              : teamMembership?.status === OrganizerMemberStatus.ACTIVE
                ? "Portal Tim Organizer"
                : teamMembership?.status === OrganizerMemberStatus.INVITED
                  ? "Undangan Tim Organizer"
                  : "Daftar Organizer"}
          </Link>
          <Link
            href="/akun/fundraiser"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-white px-3 text-center text-xs font-semibold text-ink-900 hover:bg-slate-50"
          >
            {fundraiserProfile ? "Dashboard Fundraiser" : "Daftar Fundraiser"}
          </Link>
        </Card>
        <AccountStats
          donationPaidCount={data.summary.donationPaidCount}
          supportedProgramsCount={data.summary.supportedProgramsCount}
        />
        <RecentActivity items={data.recentActivity} />
        <RecommendedPrograms items={data.recommendations} />
        <FloatingActions
          whatsappHref={data.whatsappHref}
          aiAvailable={data.aiAvailable}
          suggestedFaqs={suggestedFaqs}
        />
      </div>
      <SiteFooter settings={settings} />
    </div>
  );
}
